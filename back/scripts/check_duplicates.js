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
        // Duplicate emails
        const emails = await client.query(`
            SELECT LOWER(email) AS email, COUNT(*) AS count,
                   STRING_AGG(first_name || ' ' || last_name, ', ') AS persons,
                   STRING_AGG(id::text, ', ') AS ids
            FROM person
            GROUP BY LOWER(email)
            HAVING COUNT(*) > 1
            ORDER BY count DESC
        `);

        // Duplicate phone numbers
        const phones = await client.query(`
            SELECT phone_number, COUNT(*) AS count,
                   STRING_AGG(first_name || ' ' || last_name, ', ') AS persons,
                   STRING_AGG(id::text, ', ') AS ids
            FROM person
            WHERE phone_number IS NOT NULL AND phone_number <> ''
            GROUP BY phone_number
            HAVING COUNT(*) > 1
            ORDER BY count DESC
        `);

        // Total person count
        const total = await client.query(`SELECT COUNT(*) FROM person`);

        console.log(`\n📊 Total persons in DB: ${total.rows[0].count}\n`);

        if (emails.rows.length === 0) {
            console.log('✅ No duplicate emails found.');
        } else {
            console.log(`❌ Duplicate EMAILS (${emails.rows.length} conflict(s)):`);
            emails.rows.forEach(r => {
                console.log(`   • "${r.email}" — used by: ${r.persons} (IDs: ${r.ids})`);
            });
        }

        console.log('');

        if (phones.rows.length === 0) {
            console.log('✅ No duplicate phone numbers found.');
        } else {
            console.log(`❌ Duplicate PHONES (${phones.rows.length} conflict(s)):`);
            phones.rows.forEach(r => {
                console.log(`   • "${r.phone_number}" — used by: ${r.persons} (IDs: ${r.ids})`);
            });
        }
        console.log('');
    } finally {
        client.release();
        pool.end();
    }
}

run().catch(e => console.error('❌', e.message));
