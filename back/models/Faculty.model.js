const pool = require('../config/db');
const { checkUnique, checkDuplicate, generateIdentifier, STATUS_TRANSITIONS } = require('../utils/helpers');

const FacultyModel = {
    findAll: async ({ search, status, category, department, rank } = {}) => {
        let sql = `SELECT * FROM view_faculty WHERE 1=1`;
        const params = [];

        if (search) { params.push(`%${search}%`); sql += ` AND (first_name ILIKE $${params.length} OR last_name ILIKE $${params.length} OR email ILIKE $${params.length})`; }
        if (status) { params.push(status); sql += ` AND status = $${params.length}`; }
        if (category) { params.push(category); sql += ` AND category = $${params.length}`; }
        if (rank) { params.push(rank.replace(/_/g, ' ')); sql += ` AND LOWER(rank) = LOWER($${params.length})`; }
        if (department) { params.push(`%${department}%`); sql += ` AND department ILIKE $${params.length}`; }

        sql += ` ORDER BY last_name, first_name`;
        return pool.query(sql, params);
    },

    findByIdentifier: async (identifier) => {
        const r = await pool.query(`SELECT * FROM view_faculty WHERE identifier = $1`, [identifier]);
        return r.rows[0] || null;
    },

    create: async (data) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const { first_name, last_name, date_of_birth, place_of_birth, nationality, gender, email, phone_number,
                category = 'tenured', entry_year, faculty, department,
                rank, specialization, research_areas, phd_institution,
                habilitation = false, teaching_hours,
                contract_type = 'permanent', contract_start_date, contract_end_date,
                office_location, office_hours } = data;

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
            const identifier = await generateIdentifier(client, 'FAC', year);

            const row = await client.query(
                `INSERT INTO faculty_members
                 (person_id, identifier, category, status, entry_year, faculty, department,
                  rank, specialization, research_areas, phd_institution,
                  habilitation, teaching_hours, contract_type,
                  contract_start_date, contract_end_date, office_location, office_hours)
                 VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
                [person_id, identifier, category, year, faculty, department,
                    rank || null, specialization || null, research_areas || null, phd_institution || null,
                    habilitation, teaching_hours || null, contract_type,
                    contract_start_date || null, contract_end_date || null, office_location || null, office_hours || null]
            );

            await client.query('COMMIT');
            return { data: { person_id, identifier, ...row.rows[0] } };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },

    addRole: async (person_id, data) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const personCheck = await client.query(`SELECT id FROM person WHERE id = $1`, [person_id]);
            if (!personCheck.rows.length) { await client.query('ROLLBACK'); return { notFound: true }; }

            const existing = await client.query(`SELECT id FROM faculty_members WHERE person_id = $1`, [person_id]);
            if (existing.rows.length) { await client.query('ROLLBACK'); return { conflict: 'duplicate' }; }

            const { category = 'tenured', entry_year, faculty, department,
                rank, specialization, research_areas, phd_institution,
                habilitation = false, teaching_hours,
                contract_type = 'permanent', contract_start_date, contract_end_date, office_location } = data;

            const year = entry_year || new Date().getFullYear();
            const identifier = await generateIdentifier(client, 'FAC', year);

            const row = await client.query(
                `INSERT INTO faculty_members
                 (person_id, identifier, category, status, entry_year, faculty, department,
                  rank, specialization, research_areas, phd_institution,
                  habilitation, teaching_hours, contract_type,
                  contract_start_date, contract_end_date, office_location)
                 VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
                [person_id, identifier, category, year, faculty, department,
                    rank || null, specialization || null, research_areas || null, phd_institution || null,
                    habilitation, teaching_hours || null, contract_type,
                    contract_start_date || null, contract_end_date || null, office_location || null]
            );

            await client.query('COMMIT');
            return { data: row.rows[0], identifier };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },

    update: async (identifier, data) => {
        const { faculty, department, secondary_departments, appointment_start_date,
            rank, specialization, research_areas, phd_institution,
            habilitation, teaching_hours, contract_type,
            contract_start_date, contract_end_date, office_location, office_hours } = data;

        const r = await pool.query(
            `UPDATE faculty_members SET
                faculty                = $1,  department             = $2,
                secondary_departments  = $3,  appointment_start_date = $4,
                rank                   = $5,  specialization         = $6,
                research_areas         = $7,  phd_institution        = $8,
                habilitation           = COALESCE($9, habilitation),
                teaching_hours         = $10, contract_type          = COALESCE($11, contract_type),
                contract_start_date    = $12, contract_end_date      = $13,
                office_location        = $14, office_hours           = $15
             WHERE identifier = $16 RETURNING *`,
            [faculty || null, department || null, secondary_departments || null, appointment_start_date || null,
            rank || null, specialization || null, research_areas || null, phd_institution || null,
            habilitation !== undefined ? habilitation : null, teaching_hours || null, contract_type || null,
            contract_start_date || null, contract_end_date || null, office_location || null, office_hours || null,
                identifier]
        );
        return r.rows[0] || null;
    },

    updateStatus: async (identifier, { status, reason, changed_by = 'system' }) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const current = await client.query(`SELECT id, status FROM faculty_members WHERE identifier = $1`, [identifier]);
            if (!current.rows.length) { await client.query('ROLLBACK'); return { notFound: true }; }

            const { id: faculty_id, status: old_status } = current.rows[0];
            if (!STATUS_TRANSITIONS[old_status].includes(status)) {
                await client.query('ROLLBACK');
                return { invalidTransition: true, old_status, allowed: STATUS_TRANSITIONS[old_status] };
            }

            await client.query(`UPDATE faculty_members SET status = $1 WHERE id = $2`, [status, faculty_id]);
            await client.query(
                `INSERT INTO status_history (faculty_id, old_status, new_status, changed_by, reason)
                 VALUES ($1,$2,$3,$4,$5)`,
                [faculty_id, old_status, status, changed_by, reason || null]
            );

            await client.query('COMMIT');
            return { data: { identifier, old_status, new_status: status } };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },
};

module.exports = FacultyModel;
