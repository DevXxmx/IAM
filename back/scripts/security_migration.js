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
            console.log(`Adding security fields to ${table}...`);
            await client.query(`
                ALTER TABLE ${table}
                ADD COLUMN IF NOT EXISTS failed_attempts INTEGER DEFAULT 0,
                ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP,
                ADD COLUMN IF NOT EXISTS token_version INTEGER DEFAULT 1,
                ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255),
                ADD COLUMN IF NOT EXISTS reset_token_expiry TIMESTAMP
            `);
        }

        console.log('Creating login_history table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS login_history (
                id SERIAL PRIMARY KEY,
                person_id INTEGER REFERENCES person(id) ON DELETE CASCADE,
                role_type VARCHAR(50) NOT NULL,
                role_id INTEGER NOT NULL,
                ip_address VARCHAR(45),
                user_agent TEXT,
                status VARCHAR(20) NOT NULL, -- 'success', 'failed', 'locked'
                attempted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            )
        `);

        console.log('Creating password_history table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS password_history (
                id SERIAL PRIMARY KEY,
                role_id INTEGER NOT NULL,
                role_type VARCHAR(50) NOT NULL,
                hashed_password VARCHAR(255) NOT NULL,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await client.query('COMMIT');
        console.log('🎉 Migration successful: Security fields and history tables created.');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Migration failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}

run();
