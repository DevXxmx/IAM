const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD,
});

async function check() {
    const pw = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'password_history'`);
    console.log('password_history columns:', pw.rows.map(r => r.column_name));

    const li = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'login_history'`);
    console.log('login_history columns:', li.rows.map(r => r.column_name));
    await pool.end();
}
check();
