const pool = require('../config/db');
const { checkUnique, checkDuplicate, generateIdentifier, STATUS_TRANSITIONS } = require('../utils/helpers');

const ExternalModel = {
    findAll: async ({ search, status, category, access_level } = {}) => {
        let sql = `SELECT * FROM view_external WHERE 1=1`;
        const params = [];

        if (search) { params.push(`%${search}%`); sql += ` AND (first_name ILIKE $${params.length} OR last_name ILIKE $${params.length} OR email ILIKE $${params.length})`; }
        if (status) { params.push(status); sql += ` AND status = $${params.length}`; }
        if (category) { params.push(category); sql += ` AND category = $${params.length}`; }
        if (access_level) { params.push(access_level); sql += ` AND access_level = $${params.length}`; }

        sql += ` ORDER BY last_name, first_name`;
        return pool.query(sql, params);
    },

    findByIdentifier: async (identifier) => {
        const r = await pool.query(`SELECT * FROM view_external WHERE identifier = $1`, [identifier]);
        return r.rows[0] || null;
    },

    create: async (data) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const { first_name, last_name, date_of_birth, place_of_birth, nationality, gender, email, phone_number,
                category, entry_year, entry_date, organization_name, access_level,
                contract_start_date, contract_end_date } = data;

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
            const identifier = await generateIdentifier(client, 'EXT', year);

            const row = await client.query(
                `INSERT INTO external_members
                 (person_id, identifier, category, status, entry_year, entry_date,
                  organization_name, access_level, contract_start_date, contract_end_date)
                 VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9) RETURNING *`,
                [person_id, identifier, category, year, entry_date || null,
                    organization_name || null, access_level || 'temporary',
                    contract_start_date || null, contract_end_date || null]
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

            const existing = await client.query(`SELECT id FROM external_members WHERE person_id = $1`, [person_id]);
            if (existing.rows.length) { await client.query('ROLLBACK'); return { conflict: 'duplicate' }; }

            const { category, entry_year, entry_date, organization_name, access_level,
                contract_start_date, contract_end_date } = data;

            const year = entry_year || new Date().getFullYear();
            const identifier = await generateIdentifier(client, 'EXT', year);

            const row = await client.query(
                `INSERT INTO external_members
                 (person_id, identifier, category, status, entry_year, entry_date,
                  organization_name, access_level, contract_start_date, contract_end_date)
                 VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9) RETURNING *`,
                [person_id, identifier, category, year, entry_date || null,
                    organization_name || null, access_level || 'temporary',
                    contract_start_date || null, contract_end_date || null]
            );

            await client.query('COMMIT');
            return { data: row.rows[0], identifier };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },

    update: async (identifier, data) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const ext = await client.query(
                `SELECT id, person_id FROM external_members WHERE identifier = $1`, [identifier]
            );
            if (!ext.rows.length) { await client.query('ROLLBACK'); return null; }

            const { id: ext_id, person_id } = ext.rows[0];
            const { first_name, last_name, email, phone_number, nationality, place_of_birth,
                organization_name, access_level, entry_date, contract_start_date, contract_end_date } = data;

            await client.query(
                `UPDATE person SET
                    first_name     = COALESCE($1, first_name),
                    last_name      = COALESCE($2, last_name),
                    email          = COALESCE($3, email),
                    phone_number   = COALESCE($4, phone_number),
                    nationality    = COALESCE($5, nationality),
                    place_of_birth = COALESCE($6, place_of_birth)
                 WHERE id = $7`,
                [first_name || null, last_name || null, email || null, phone_number || null,
                nationality || null, place_of_birth || null, person_id]
            );

            const updated = await client.query(
                `UPDATE external_members SET
                    organization_name   = $1, access_level        = $2,
                    entry_date          = $3, contract_start_date = $4,
                    contract_end_date   = $5
                 WHERE id = $6 RETURNING *`,
                [organization_name || null, access_level || null, entry_date || null,
                contract_start_date || null, contract_end_date || null, ext_id]
            );

            await client.query('COMMIT');
            return updated.rows[0];
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },

    updateStatus: async (identifier, { status, reason, changed_by = 'system' }) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const current = await client.query(`SELECT id, status FROM external_members WHERE identifier = $1`, [identifier]);
            if (!current.rows.length) { await client.query('ROLLBACK'); return { notFound: true }; }

            const { id: external_id, status: old_status } = current.rows[0];
            if (!STATUS_TRANSITIONS[old_status].includes(status)) {
                await client.query('ROLLBACK');
                return { invalidTransition: true, old_status, allowed: STATUS_TRANSITIONS[old_status] };
            }

            await client.query(`UPDATE external_members SET status = $1 WHERE id = $2`, [status, external_id]);
            await client.query(
                `INSERT INTO status_history (external_id, old_status, new_status, changed_by, reason)
                 VALUES ($1,$2,$3,$4,$5)`,
                [external_id, old_status, status, changed_by, reason || null]
            );

            await client.query('COMMIT');
            return { data: { identifier, old_status, new_status: status } };
        } catch (err) {
            await client.query('ROLLBACK'); throw err;
        } finally { client.release(); }
    },
};

module.exports = ExternalModel;
