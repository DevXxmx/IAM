const pool = require('../config/db');
const { checkUnique, checkDuplicate, generateIdentifier, STATUS_TRANSITIONS } = require('../utils/helpers');

const StudentModel = {
    /** List students with optional filters */
    findAll: async ({ search, status, category, faculty, department, scholarship } = {}) => {
        let sql = `SELECT * FROM view_students WHERE 1=1`;
        const params = [];

        if (search) {
            params.push(`%${search}%`);
            sql += ` AND (first_name ILIKE $${params.length} OR last_name ILIKE $${params.length} OR email ILIKE $${params.length})`;
        }
        if (status) { params.push(status); sql += ` AND status = $${params.length}`; }
        if (category) { params.push(category); sql += ` AND category = $${params.length}`; }
        if (faculty) { params.push(`%${faculty}%`); sql += ` AND faculty ILIKE $${params.length}`; }
        if (department) { params.push(`%${department}%`); sql += ` AND department ILIKE $${params.length}`; }
        if (scholarship !== undefined) {
            params.push(scholarship === 'true');
            sql += ` AND scholarship_status = $${params.length}`;
        }

        sql += ` ORDER BY last_name, first_name`;
        return pool.query(sql, params);
    },

    /** Get one student by identifier */
    findByIdentifier: async (identifier) => {
        const r = await pool.query(`SELECT * FROM view_students WHERE identifier = $1`, [identifier]);
        return r.rows[0] || null;
    },

    /** Create person + student role in one transaction */
    create: async (data) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const { first_name, last_name, date_of_birth, place_of_birth, nationality, gender,
                email, phone_number, category = 'undergraduate', entry_year,
                faculty, department, chosen_major, chosen_program, student_group,
                high_school_diploma_type, high_school_diploma_year, high_school_honors,
                scholarship_status = false, supervisor_faculty_id, home_institution, expected_departure_date } = data;

            const dupId = await checkDuplicate(client, first_name, last_name, date_of_birth);
            if (dupId) { await client.query('ROLLBACK'); return { conflict: 'duplicate', existing_id: dupId }; }

            const conflict = await checkUnique(client, email, phone_number);
            if (conflict) { await client.query('ROLLBACK'); return { conflict: 'unique', ...conflict }; }

            const personRow = await client.query(
                `INSERT INTO person (first_name,last_name,date_of_birth,place_of_birth,nationality,gender,email,phone_number)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
                [first_name, last_name, date_of_birth, place_of_birth, nationality, gender, email, phone_number]
            );
            const person_id = personRow.rows[0].id;

            const year = entry_year || new Date().getFullYear();
            const prefix = category === 'phd_candidate' ? 'PHD' : 'STU';
            const identifier = await generateIdentifier(client, prefix, year);

            const studentRow = await client.query(
                `INSERT INTO students
                 (person_id, identifier, category, status, entry_year, faculty, department,
                  chosen_major, chosen_program, student_group, high_school_diploma_type,
                  high_school_diploma_year, high_school_honors, scholarship_status,
                  supervisor_faculty_id, home_institution, expected_departure_date)
                 VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
                [person_id, identifier, category, year,
                    faculty || null, department || null, chosen_major || null, chosen_program || null, student_group || null,
                    high_school_diploma_type || null, high_school_diploma_year || null, high_school_honors || null,
                    scholarship_status, supervisor_faculty_id || null, home_institution || null, expected_departure_date || null]
            );

            await client.query('COMMIT');
            return { data: { person_id, identifier, ...studentRow.rows[0] } };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },

    /** Add student role to an existing person */
    addRole: async (person_id, data) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const personCheck = await client.query(`SELECT id FROM person WHERE id = $1`, [person_id]);
            if (!personCheck.rows.length) { await client.query('ROLLBACK'); return { notFound: true }; }

            const existing = await client.query(`SELECT id FROM students WHERE person_id = $1`, [person_id]);
            if (existing.rows.length) { await client.query('ROLLBACK'); return { conflict: 'duplicate' }; }

            const { category = 'phd_candidate', entry_year, faculty, department,
                chosen_major, chosen_program, scholarship_status = false, supervisor_faculty_id } = data;

            const year = entry_year || new Date().getFullYear();
            const prefix = category === 'phd_candidate' ? 'PHD' : 'STU';
            const identifier = await generateIdentifier(client, prefix, year);

            const row = await client.query(
                `INSERT INTO students
                 (person_id, identifier, category, status, entry_year, faculty, department,
                  chosen_major, chosen_program, scholarship_status, supervisor_faculty_id)
                 VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
                [person_id, identifier, category, year,
                    faculty || null, department || null, chosen_major || null, chosen_program || null,
                    scholarship_status, supervisor_faculty_id || null]
            );

            await client.query('COMMIT');
            return { data: row.rows[0], identifier };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },

    /** Update student role fields */
    update: async (identifier, { category, faculty, department, chosen_major, chosen_program,
        student_group, scholarship_status, supervisor_faculty_id }) => {
        const r = await pool.query(
            `UPDATE students SET
                category              = COALESCE($1::student_category, category),
                faculty               = COALESCE($2, faculty),
                department            = COALESCE($3, department),
                chosen_major          = COALESCE($4, chosen_major),
                chosen_program        = COALESCE($5, chosen_program),
                student_group         = COALESCE($6, student_group),
                scholarship_status    = COALESCE($7, scholarship_status),
                supervisor_faculty_id = COALESCE($8, supervisor_faculty_id)
             WHERE identifier = $9 RETURNING *`,
            [category, faculty, department, chosen_major, chosen_program, student_group, scholarship_status, supervisor_faculty_id, identifier]
        );
        return r.rows[0] || null;
    },

    /** Update status with history logging */
    updateStatus: async (identifier, { status, reason, changed_by = 'system' }) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const current = await client.query(`SELECT id, status FROM students WHERE identifier = $1`, [identifier]);
            if (!current.rows.length) { await client.query('ROLLBACK'); return { notFound: true }; }

            const { id: student_id, status: old_status } = current.rows[0];

            if (!STATUS_TRANSITIONS[old_status].includes(status)) {
                await client.query('ROLLBACK');
                return { invalidTransition: true, old_status, allowed: STATUS_TRANSITIONS[old_status] };
            }

            await client.query(`UPDATE students SET status = $1 WHERE id = $2`, [status, student_id]);
            await client.query(
                `INSERT INTO status_history (student_id, old_status, new_status, changed_by, reason)
                 VALUES ($1,$2,$3,$4,$5)`,
                [student_id, old_status, status, changed_by, reason || null]
            );

            await client.query('COMMIT');
            return { data: { identifier, old_status, new_status: status } };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },
};

module.exports = StudentModel;
