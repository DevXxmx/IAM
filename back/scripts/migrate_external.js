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

        // 1. Create enum for external category if needed, or just use text if enum is unavailable.
        // For simplicity and matching recent fixes, we will use VARCHAR/TEXT for categories with app-level validation.

        // 2. Create external_members table
        await client.query(`
      CREATE TABLE IF NOT EXISTS external_members (
        id SERIAL PRIMARY KEY,
        person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
        identifier VARCHAR(15) UNIQUE NOT NULL,
        category VARCHAR(50) NOT NULL, -- 'contractor_vendor' or 'alumni'
        status account_status NOT NULL DEFAULT 'pending',
        organization_name VARCHAR(150),
        access_level VARCHAR(50) DEFAULT 'temporary',
        entry_year SMALLINT,
        entry_date DATE,
        contract_start_date DATE,
        contract_end_date DATE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(person_id) -- One external role per person
      )
    `);
        console.log('✅ Table external_members created/verified');

        // 3. Create view_external
        await client.query('DROP VIEW IF EXISTS view_external CASCADE');
        await client.query(`
      CREATE VIEW view_external AS
      SELECT
        e.id, e.identifier, e.category, e.status, e.organization_name,
        e.access_level, e.entry_year, e.entry_date,
        e.contract_start_date, e.contract_end_date,
        e.person_id, e.created_at,
        p.first_name, p.last_name, p.date_of_birth, p.place_of_birth,
        p.nationality, p.gender, p.email, p.phone_number
      FROM external_members e
      JOIN person p ON p.id = e.person_id
    `);
        console.log('✅ View view_external created');

        // 4. Update status_history table logic if needed. 
        // Usually status_history relies on role_id columns: student_id, staff_id, faculty_id.
        // We need to add external_id to status_history.
        const historyColsResult = await client.query(`
        SELECT column_name FROM information_schema.columns 
        WHERE table_name='status_history'
    `);
        const historyCols = historyColsResult.rows.map(r => r.column_name);
        if (!historyCols.includes('external_id')) {
            await client.query(`
            ALTER TABLE status_history 
            ADD COLUMN external_id INTEGER REFERENCES external_members(id) ON DELETE CASCADE
        `);
            console.log('✅ column external_id added to status_history');

            // Drop the old 3-way CHECK constraint and add the 4-way one
            // The constraint name may vary, so we drop by finding its name first
            await client.query(`
              DO $$ DECLARE r RECORD;
              BEGIN
                FOR r IN (
                  SELECT conname FROM pg_constraint
                  WHERE conrelid = 'status_history'::regclass AND contype = 'c'
                ) LOOP
                  EXECUTE 'ALTER TABLE status_history DROP CONSTRAINT ' || quote_ident(r.conname);
                END LOOP;
              END $$;
            `);
            await client.query(`
              ALTER TABLE status_history ADD CONSTRAINT status_history_check CHECK (
                (student_id  IS NOT NULL)::int +
                (faculty_id  IS NOT NULL)::int +
                (staff_id    IS NOT NULL)::int +
                (external_id IS NOT NULL)::int = 1
              );
            `);
            console.log('✅ status_history CHECK constraint updated to include external_id');
        }

        await client.query('COMMIT');
        console.log('🎉 Migration successful');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Migration failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}

run();
