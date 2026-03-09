require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    database: process.env.DB_NAME, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

async function run() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Add UNIQUE on email (case-insensitive via unique index)
        await client.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS person_email_unique_idx
            ON person (LOWER(email))
        `);
        console.log('✅ UNIQUE index on email (case-insensitive) created');

        // Add UNIQUE on phone_number (skip if NULL or empty)
        await client.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS person_phone_unique_idx
            ON person (phone_number)
            WHERE phone_number IS NOT NULL AND phone_number <> ''
        `);
        console.log('✅ UNIQUE index on phone_number created');

        await client.query('COMMIT');
        console.log('🎉 DB constraints applied successfully');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Migration failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}

run();
