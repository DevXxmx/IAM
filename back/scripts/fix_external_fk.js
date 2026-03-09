require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    database: process.env.DB_NAME, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
});

async function run() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Drop the broken FK that points to the non-existent 'external_actors' table
        await client.query(`
            ALTER TABLE status_history
            DROP CONSTRAINT status_history_external_id_fkey
        `);
        console.log('✅ Dropped broken FK (was pointing to external_actors)');

        // Add the correct FK pointing to external_members
        await client.query(`
            ALTER TABLE status_history
            ADD CONSTRAINT status_history_external_id_fkey
            FOREIGN KEY (external_id) REFERENCES external_members(id) ON DELETE CASCADE
        `);
        console.log('✅ Added correct FK → external_members(id)');

        await client.query('COMMIT');
        console.log('\n🎉 Fix applied successfully');

        // Verify
        const test = await client.query(`
            SELECT kcu.column_name, ccu.table_name AS foreign_table
            FROM information_schema.table_constraints AS tc
            JOIN information_schema.key_column_usage AS kcu ON tc.constraint_name = kcu.constraint_name
            JOIN information_schema.constraint_column_usage AS ccu ON ccu.constraint_name = tc.constraint_name
            WHERE tc.constraint_type = 'FOREIGN KEY'
              AND tc.table_name = 'status_history'
              AND kcu.column_name = 'external_id'
        `);
        console.log('\n=== external_id FK now points to ===');
        test.rows.forEach(r => console.log(`  external_id → ${r.foreign_table}(id)`));

    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Fix failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}
run();
