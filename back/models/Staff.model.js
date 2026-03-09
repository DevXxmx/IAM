const pool = require('../config/db');
const { checkUnique, checkDuplicate, generateIdentifier, STATUS_TRANSITIONS } = require('../utils/helpers');

const StaffModel = {
    findAll: async ({ search, status, category, department } = {}) => {
        let sql = `SELECT * FROM view_staff WHERE 1=1`;
        const params = [];

        if (search) { params.push(`%${search}%`); sql += ` AND (first_name ILIKE $${params.length} OR last_name ILIKE $${params.length} OR email ILIKE $${params.length})`; }
        if (status) { params.push(status); sql += ` AND status = $${params.length}`; }
        if (category) { params.push(category); sql += ` AND category = $${params.length}`; }
        if (department) { params.push(`%${department}%`); sql += ` AND department ILIKE $${params.length}`; }

        sql += ` ORDER BY last_name, first_name`;
        return pool.query(sql, params);
    },

    findByIdentifier: async (identifier) => {
        const r = await pool.query(`SELECT * FROM view_staff WHERE identifier = $1`, [identifier]);
        return r.rows[0] || null;
    },

    create: async (data) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const { first_name, last_name, date_of_birth, place_of_birth, nationality, gender, email, phone_number,
                category = 'administrative', entry_year, department, position, grade,
                entry_date, contract_start_date, contract_end_date } = data;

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
            const identifier = await generateIdentifier(client, 'STF', year);

            const row = await client.query(
                `INSERT INTO staff_members
                 (person_id, identifier, category, status, entry_year, entry_date,
                  department, position, grade, contract_start_date, contract_end_date)
                 VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
                [person_id, identifier, category, year, entry_date || null, department,
                    position || null, grade || null, contract_start_date || null, contract_end_date || null]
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

            const existing = await client.query(`SELECT id FROM staff_members WHERE person_id = $1`, [person_id]);
            if (existing.rows.length) { await client.query('ROLLBACK'); return { conflict: 'duplicate' }; }

            const { category = 'administrative', entry_year, department, position, grade,
                entry_date, contract_start_date, contract_end_date } = data;

            const year = entry_year || new Date().getFullYear();
            const identifier = await generateIdentifier(client, 'STF', year);

            const row = await client.query(
                `INSERT INTO staff_members
                 (person_id, identifier, category, status, entry_year, entry_date,
                  department, position, grade, contract_start_date, contract_end_date)
                 VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
                [person_id, identifier, category, year, entry_date || null,
                    department || null, position || null, grade || null, contract_start_date || null, contract_end_date || null]
            );

            await client.query('COMMIT');
            return { data: row.rows[0], identifier };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },

    update: async (identifier, { department, position, grade, entry_date, contract_start_date, contract_end_date }) => {
        const r = await pool.query(
            `UPDATE staff_members SET
                department          = $1, position    = $2,
                grade               = $3, entry_date  = $4,
                contract_start_date = $5, contract_end_date = $6
             WHERE identifier = $7 RETURNING *`,
            [department || null, position || null, grade || null, entry_date || null,
            contract_start_date || null, contract_end_date || null, identifier]
        );
        return r.rows[0] || null;
    },

    updateStatus: async (identifier, { status, reason, changed_by = 'system' }) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const current = await client.query(`SELECT id, status FROM staff_members WHERE identifier = $1`, [identifier]);
            if (!current.rows.length) { await client.query('ROLLBACK'); return { notFound: true }; }

            const { id: staff_id, status: old_status } = current.rows[0];
            if (!STATUS_TRANSITIONS[old_status].includes(status)) {
                await client.query('ROLLBACK');
                return { invalidTransition: true, old_status, allowed: STATUS_TRANSITIONS[old_status] };
            }

            await client.query(`UPDATE staff_members SET status = $1 WHERE id = $2`, [status, staff_id]);
            await client.query(
                `INSERT INTO status_history (staff_id, old_status, new_status, changed_by, reason)
                 VALUES ($1,$2,$3,$4,$5)`,
                [staff_id, old_status, status, changed_by, reason || null]
            );

            await client.query('COMMIT');
            return { data: { identifier, old_status, new_status: status } };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },
};

module.exports = StaffModel;
