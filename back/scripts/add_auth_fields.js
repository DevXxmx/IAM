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
        await client.query('BEGIN');

        const tables = ['students', 'faculty_members', 'staff_members', 'external_members'];

        for (const table of tables) {
            console.log(`Adding auth fields to ${table}...`);
            await client.query(`
                ALTER TABLE ${table}
                ADD COLUMN IF NOT EXISTS password VARCHAR(255),
                ADD COLUMN IF NOT EXISTS is_first_login BOOLEAN DEFAULT TRUE,
                ADD COLUMN IF NOT EXISTS otp_code VARCHAR(10),
                ADD COLUMN IF NOT EXISTS otp_expiry TIMESTAMP
            `);
        }

        await client.query('COMMIT');
        console.log('🎉 Migration successful: Auth fields added to all role tables.');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Migration failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}

run();
