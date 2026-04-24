const pool = require('../config/db');

const AdminController = {
    /**
     * List all accounts that are currently locked or have failed attempts
     */
    getLockedAccounts: async (req, res) => {
        try {
            const tables = ['students', 'faculty_members', 'staff_members', 'external_members'];
            let allLocked = [];

            for (const table of tables) {
                const query = `
                    SELECT p.id as person_id, p.first_name, p.last_name, p.email, 
                           t.id as role_id, t.failed_attempts, t.locked_until, '${table}' as role_type
                    FROM person p
                    JOIN ${table} t ON t.person_id = p.id
                    WHERE t.failed_attempts > 0 OR t.locked_until IS NOT NULL
                `;
                const result = await pool.query(query);
                allLocked = [...allLocked, ...result.rows];
            }

            res.json(allLocked);
        } catch (err) {
            console.error('Get locked accounts error:', err);
            res.status(500).json({ message: 'Server error.' });
        }
    },

    /**
     * Unlock a specific account
     */
    unlockAccount: async (req, res) => {
        const { role_id, role_type } = req.body;
        try {
            const validTables = ['students', 'faculty_members', 'staff_members', 'external_members'];
            if (!validTables.includes(role_type)) return res.status(400).json({ message: 'Invalid role type.' });

            await pool.query(
                `UPDATE ${role_type} SET failed_attempts = 0, locked_until = NULL WHERE id = $1`,
                [role_id]
            );

            res.json({ message: 'Account unlocked successfully.' });
        } catch (err) {
            console.error('Unlock account error:', err);
            res.status(500).json({ message: 'Server error.' });
        }
    },

    /**
     * Get login history for a users
     */
    getLoginHistory: async (req, res) => {
        try {
            const query = `
                SELECT lh.*, p.first_name, p.last_name, p.email
                FROM login_history lh
                JOIN person p ON lh.person_id = p.id
                ORDER BY lh.attempted_at DESC
                LIMIT 100
            `;
            const result = await pool.query(query);
            res.json(result.rows);
        } catch (err) {
            console.error('Get history error:', err);
            res.status(500).json({ message: 'Server error.' });
        }
    }
};

module.exports = AdminController;
