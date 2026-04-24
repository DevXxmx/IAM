const { Pool } = require('pg');
require('dotenv').config();
const p = new Pool({ host: process.env.DB_HOST, port: process.env.DB_PORT, database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });

async function run() {
    const [sc, fc, stc] = await Promise.all([
        p.query('SELECT DISTINCT category FROM students'),
        p.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'faculty_members'"),
        p.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'staff_members'"),
    ]);
    console.log('Student categories:', sc.rows.map(r => r.category));
    console.log('Faculty cols:', fc.rows.map(r => r.column_name));
    console.log('Staff cols:', stc.rows.map(r => r.column_name));
    await p.end();
}
run();
