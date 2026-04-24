const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

async function check() {
    const tables = ['students', 'faculty_members', 'staff_members', 'external_members'];
    for (const table of tables) {
        console.log(`Checking table: ${table}`);
        const res = await pool.query(`SELECT id, person_id, failed_attempts, locked_until FROM ${table} WHERE failed_attempts > 0 OR locked_until IS NOT NULL`);
        console.log(JSON.stringify(res.rows, null, 2));
    }
    await pool.end();
}

check();
