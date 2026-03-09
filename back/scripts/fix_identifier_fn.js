require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

async function run() {
    const client = await pool.connect();
    try {
        // Drop old version first (parameter names differ between old and new)
        await client.query(`DROP FUNCTION IF EXISTS fn_generate_identifier(TEXT, INT)`);

        await client.query(`
            CREATE FUNCTION fn_generate_identifier(prefix TEXT, year INT) RETURNS TEXT AS $$
            DECLARE seq INT;
            padded TEXT;
            BEGIN
            SELECT COALESCE(
                MAX(NULLIF(regexp_replace(identifier, '^[A-Z]+-\\d+-', ''), '')::int),
                0
            ) + 1 INTO seq
            FROM (
                SELECT identifier FROM students
                UNION ALL SELECT identifier FROM faculty_members
                UNION ALL SELECT identifier FROM staff_members
                UNION ALL SELECT identifier FROM external_members
            ) all_ids
            WHERE identifier LIKE prefix || '-' || year || '-%';
            padded := LPAD(seq::text, 4, '0');
            RETURN prefix || '-' || year || '-' || padded;
            END;
            $$ LANGUAGE plpgsql;
        `);
        console.log('✅ fn_generate_identifier updated — external_members now included');
    } catch (err) {
        console.error('❌ Failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}

run();

