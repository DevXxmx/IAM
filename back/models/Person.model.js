const pool = require('../config/db');
const { checkUnique, checkDuplicate } = require('../utils/helpers');

const PersonModel = {
    /** List all persons with optional search + role filter */
    findAll: async ({ search, role } = {}) => {
        let sql = `
            SELECT
                p.id, p.first_name, p.last_name, p.date_of_birth,
                p.place_of_birth, p.nationality, p.gender,
                p.email, p.phone_number, p.created_at,
                CASE WHEN s.id  IS NOT NULL THEN true ELSE false END AS is_student,
                CASE WHEN f.id  IS NOT NULL THEN true ELSE false END AS is_faculty,
                CASE WHEN sm.id IS NOT NULL THEN true ELSE false END AS is_staff,
                CASE WHEN e.id  IS NOT NULL THEN true ELSE false END AS is_external
            FROM person p
            LEFT JOIN students         s  ON s.person_id  = p.id
            LEFT JOIN faculty_members  f  ON f.person_id  = p.id
            LEFT JOIN staff_members    sm ON sm.person_id = p.id
            LEFT JOIN external_members e  ON e.person_id  = p.id
            WHERE 1=1`;
        const params = [];

        if (search) {
            params.push(`%${search}%`);
            sql += ` AND (p.first_name ILIKE $${params.length}
                      OR p.last_name  ILIKE $${params.length}
                      OR p.email      ILIKE $${params.length})`;
        }
        if (role === 'student') sql += ` AND s.id  IS NOT NULL`;
        if (role === 'faculty') sql += ` AND f.id  IS NOT NULL`;
        if (role === 'staff') sql += ` AND sm.id IS NOT NULL`;
        if (role === 'external') sql += ` AND e.id  IS NOT NULL`;

        sql += ` ORDER BY p.last_name, p.first_name`;
        return pool.query(sql, params);
    },

    /** Find a single person with all their role data */
    findById: async (id) => {
        const person = await pool.query(
            `SELECT id, first_name, last_name, date_of_birth, place_of_birth,
                    nationality, gender, email, phone_number, created_at
             FROM person WHERE id = $1`, [id]
        );
        if (person.rows.length === 0) return null;

        const [students, faculty, staff, external] = await Promise.all([
            pool.query(`SELECT * FROM students         WHERE person_id = $1`, [id]),
            pool.query(`SELECT * FROM faculty_members  WHERE person_id = $1`, [id]),
            pool.query(`SELECT * FROM staff_members    WHERE person_id = $1`, [id]),
            pool.query(`SELECT * FROM external_members WHERE person_id = $1`, [id]),
        ]);

        return {
            ...person.rows[0],
            roles: { student: students.rows, faculty: faculty.rows, staff: staff.rows, external: external.rows }
        };
    },

    /** Create a new bare person (no role). Returns the created row. */
    create: async ({ first_name, last_name, date_of_birth, place_of_birth, nationality, gender, email, phone_number }) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Duplicate name+dob check
            const dup = await client.query(
                `SELECT id FROM person WHERE LOWER(first_name)=LOWER($1) AND LOWER(last_name)=LOWER($2) AND date_of_birth=$3`,
                [first_name, last_name, date_of_birth]
            );
            if (dup.rows.length > 0) {
                await client.query('ROLLBACK');
                return { conflict: 'duplicate', existing_id: dup.rows[0].id };
            }

            // Unique email + phone check
            const conflict = await checkUnique(client, email, phone_number);
            if (conflict) {
                await client.query('ROLLBACK');
                return { conflict: 'unique', ...conflict };
            }

            const result = await client.query(
                `INSERT INTO person
                 (first_name, last_name, date_of_birth, place_of_birth, nationality, gender, email, phone_number)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
                [first_name, last_name, date_of_birth, place_of_birth, nationality, gender, email, phone_number]
            );
            await client.query('COMMIT');
            return { data: result.rows[0] };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },

    /** Update an existing person's info. Returns the updated row. */
    update: async (id, { first_name, last_name, date_of_birth, place_of_birth, nationality, gender, email, phone_number }) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const conflict = await checkUnique(client, email, phone_number, id);
            if (conflict) {
                await client.query('ROLLBACK');
                return { conflict: 'unique', ...conflict };
            }

            const result = await client.query(
                `UPDATE person SET
                    first_name     = COALESCE($1, first_name),
                    last_name      = COALESCE($2, last_name),
                    date_of_birth  = COALESCE($3, date_of_birth),
                    place_of_birth = COALESCE($4, place_of_birth),
                    nationality    = COALESCE($5, nationality),
                    gender         = COALESCE($6::person_gender, gender),
                    email          = COALESCE($7, email),
                    phone_number   = COALESCE($8, phone_number)
                 WHERE id = $9 RETURNING *`,
                [first_name, last_name, date_of_birth, place_of_birth, nationality, gender, email, phone_number, id]
            );
            await client.query('COMMIT');
            return { data: result.rows[0] || null };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },

    /** Delete a person by id. Returns the deleted row. */
    remove: async (id) => {
        const result = await pool.query(
            `DELETE FROM person WHERE id = $1 RETURNING id, first_name, last_name`, [id]
        );
        return result.rows[0] || null;
    },
};

module.exports = PersonModel;
