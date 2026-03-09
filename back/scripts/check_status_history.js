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
        // 1. All constraints on status_history (CHECK + FK)
        const constraints = await client.query(`
            SELECT conname, contype, pg_get_constraintdef(oid) AS def
            FROM pg_constraint
            WHERE conrelid = 'status_history'::regclass
            ORDER BY contype
        `);
        console.log('\n=== status_history constraints ===');
        constraints.rows.forEach(r => console.log(`[${r.contype}] ${r.conname}: ${r.def}`));

        // 2. Try a test INSERT with a real external_members id
        const ext = await client.query(`SELECT id, identifier FROM external_members LIMIT 1`);
        if (ext.rows.length === 0) {
            console.log('\nNo external members found — cannot test insert');
        } else {
            const { id, identifier } = ext.rows[0];
            console.log(`\n=== Testing INSERT for external_id=${id} (${identifier}) ===`);
            try {
                await client.query('BEGIN');
                await client.query(`
                    INSERT INTO status_history (external_id, old_status, new_status, changed_by, reason)
                    VALUES ($1, 'pending', 'pending', 'test', 'diagnostic')
                `, [id]);
                await client.query('ROLLBACK'); // don't actually save it
                console.log('✅ INSERT succeeded (rolled back)');
            } catch (e) {
                await client.query('ROLLBACK');
                console.log(`❌ INSERT failed: [${e.code}] ${e.message}`);
                if (e.detail) console.log('   Detail:', e.detail);
            }
        }

        // 3. Check fk columns on status_history
        const fks = await client.query(`
            SELECT kcu.column_name, ccu.table_name AS foreign_table, ccu.column_name AS foreign_column
            FROM information_schema.table_constraints AS tc
            JOIN information_schema.key_column_usage AS kcu ON tc.constraint_name = kcu.constraint_name
            JOIN information_schema.constraint_column_usage AS ccu ON ccu.constraint_name = tc.constraint_name
            WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = 'status_history'
        `);
        console.log('\n=== FK constraints on status_history ===');
        if (fks.rows.length === 0) console.log('  None found');
        fks.rows.forEach(r => console.log(`  ${r.column_name} → ${r.foreign_table}(${r.foreign_column})`));

    } finally {
        client.release();
        pool.end();
    }
}
run();
