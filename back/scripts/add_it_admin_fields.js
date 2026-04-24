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

        console.log('Adding IT Admin and Security Question fields to staff_members...');
        await client.query(`
            ALTER TABLE staff_members
            ADD COLUMN IF NOT EXISTS is_it_admin BOOLEAN DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS security_question TEXT,
            ADD COLUMN IF NOT EXISTS security_answer VARCHAR(255)
        `);

        await client.query('COMMIT');
        console.log('🎉 Migration successful: IT Admin and Security fields added to staff_members.');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Migration failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}

run();
