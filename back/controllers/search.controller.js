const pool = require('../config/db');
const { buildSearchConditions } = require('../utils/helpers');

exports.globalSearch = async (req, res, next) => {
    try {
        const { q = '', type, status, year } = req.query;
        const results = {};

        if (!type || type === 'student') {
            const { where, params } = buildSearchConditions('s', q, status, year);
            const r = await pool.query(
                `SELECT 'student' AS type, s.identifier, p.first_name, p.last_name,
                        p.email, s.status, s.entry_year, s.faculty, s.department, s.category AS role_category
                 FROM students s JOIN person p ON p.id = s.person_id ${where}
                 ORDER BY p.last_name, p.first_name`, params);
            results.students = r.rows;
        }

        if (!type || type === 'faculty') {
            const { where, params } = buildSearchConditions('f', q, status, year);
            const r = await pool.query(
                `SELECT 'faculty' AS type, f.identifier, p.first_name, p.last_name,
                        p.email, f.status, f.entry_year, f.faculty, f.department, f.category AS role_category
                 FROM faculty_members f JOIN person p ON p.id = f.person_id ${where}
                 ORDER BY p.last_name, p.first_name`, params);
            results.faculty = r.rows;
        }

        if (!type || type === 'staff') {
            const { where, params } = buildSearchConditions('sm', q, status, year);
            const r = await pool.query(
                `SELECT 'staff' AS type, sm.identifier, p.first_name, p.last_name,
                        p.email, sm.status, sm.entry_year, sm.department, sm.category AS role_category
                 FROM staff_members sm JOIN person p ON p.id = sm.person_id ${where}
                 ORDER BY p.last_name, p.first_name`, params);
            results.staff = r.rows;
        }

        if (!type || type === 'external') {
            const { where, params } = buildSearchConditions('e', q, status, year);
            const r = await pool.query(
                `SELECT 'external' AS type, e.identifier, p.first_name, p.last_name,
                        p.email, e.status, e.entry_year, e.organization_name AS department, e.category AS role_category
                 FROM external_members e JOIN person p ON p.id = e.person_id ${where}
                 ORDER BY p.last_name, p.first_name`, params);
            results.external = r.rows;
        }

        const total = Object.values(results).reduce((sum, arr) => sum + arr.length, 0);
        res.json({ success: true, query: q, total, results });
    } catch (err) { next(err); }
};

exports.getStats = async (req, res, next) => {
    try {
        const [students, faculty, staff, external, persons] = await Promise.all([
            pool.query(`SELECT status, COUNT(*) AS count FROM students GROUP BY status ORDER BY status`),
            pool.query(`SELECT status, COUNT(*) AS count FROM faculty_members GROUP BY status ORDER BY status`),
            pool.query(`SELECT status, COUNT(*) AS count FROM staff_members GROUP BY status ORDER BY status`),
            pool.query(`SELECT status, COUNT(*) AS count FROM external_members GROUP BY status ORDER BY status`),
            pool.query(`SELECT COUNT(*) AS count FROM person`),
        ]);
        const toMap = (rows) => rows.reduce((acc, r) => { acc[r.status] = parseInt(r.count); return acc; }, {});
        res.json({
            success: true, data: {
                total_persons: parseInt(persons.rows[0].count),
                students: toMap(students.rows), faculty: toMap(faculty.rows),
                staff: toMap(staff.rows), external: toMap(external.rows),
            }
        });
    } catch (err) { next(err); }
};

exports.getExpiringContracts = async (req, res, next) => {
    try {
        const days = Math.min(parseInt(req.query.days) || 90, 365);
        const interval = `INTERVAL '1 day' * $1`;
        const contractQuery = (table, alias) => `
            SELECT ${alias}.identifier, p.first_name, p.last_name, p.email,
                   ${alias}.department, ${alias}.category, ${alias}.contract_end_date,
                   (${alias}.contract_end_date - CURRENT_DATE) AS days_remaining
            FROM ${table} ${alias} JOIN person p ON p.id = ${alias}.person_id
            WHERE ${alias}.contract_end_date IS NOT NULL
              AND ${alias}.contract_end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + ${interval}
              AND ${alias}.status = 'active'
            ORDER BY ${alias}.contract_end_date`;

        const [faculty, staff, external] = await Promise.all([
            pool.query(contractQuery('faculty_members', 'f'), [days]),
            pool.query(contractQuery('staff_members', 'sm'), [days]),
            pool.query(`
                SELECT e.identifier, p.first_name, p.last_name, p.email,
                       e.organization_name AS department, e.category, e.contract_end_date,
                       (e.contract_end_date - CURRENT_DATE) AS days_remaining
                FROM external_members e JOIN person p ON p.id = e.person_id
                WHERE e.contract_end_date IS NOT NULL
                  AND e.contract_end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + ${interval}
                  AND e.status = 'active'
                ORDER BY e.contract_end_date`, [days]),
        ]);

        res.json({
            success: true, within_days: days, data: {
                faculty: faculty.rows, staff: staff.rows, external: external.rows,
                total: faculty.rows.length + staff.rows.length + external.rows.length
            }
        });
    } catch (err) { next(err); }
};

exports.getDualRoles = async (req, res, next) => {
    try {
        const r = await pool.query(`
            SELECT p.id AS person_id, p.first_name, p.last_name, p.email,
                CASE WHEN s.id  IS NOT NULL THEN true ELSE false END AS is_student,
                CASE WHEN f.id  IS NOT NULL THEN true ELSE false END AS is_faculty,
                CASE WHEN sm.id IS NOT NULL THEN true ELSE false END AS is_staff,
                CASE WHEN e.id  IS NOT NULL THEN true ELSE false END AS is_external,
                s.identifier  AS student_identifier,  f.identifier  AS faculty_identifier,
                sm.identifier AS staff_identifier,    e.identifier  AS external_identifier
            FROM person p
            LEFT JOIN students         s  ON s.person_id  = p.id
            LEFT JOIN faculty_members  f  ON f.person_id  = p.id
            LEFT JOIN staff_members    sm ON sm.person_id = p.id
            LEFT JOIN external_members e  ON e.person_id  = p.id
            WHERE ((s.id IS NOT NULL)::int + (f.id IS NOT NULL)::int +
                   (sm.id IS NOT NULL)::int + (e.id IS NOT NULL)::int) > 1
            ORDER BY p.last_name, p.first_name`);
        res.json({ success: true, count: r.rows.length, data: r.rows });
    } catch (err) { next(err); }
};

exports.getStatusHistory = async (req, res, next) => {
    try {
        const { role, identifier } = req.params;
        const roleMap = {
            student: { table: 'students', fk: 'student_id' },
            faculty: { table: 'faculty_members', fk: 'faculty_id' },
            staff: { table: 'staff_members', fk: 'staff_id' },
            external: { table: 'external_members', fk: 'external_id' },
        };
        const mapping = roleMap[role];
        if (!mapping)
            return res.status(400).json({ success: false, message: `Invalid role '${role}'. Must be one of: student, faculty, staff, external` });

        const entity = await pool.query(`SELECT id FROM ${mapping.table} WHERE identifier = $1`, [identifier]);
        if (!entity.rows.length)
            return res.status(404).json({ success: false, message: `${role} not found` });

        const history = await pool.query(
            `SELECT old_status, new_status, changed_by, reason, changed_at
             FROM status_history WHERE ${mapping.fk} = $1
             ORDER BY changed_at DESC`,
            [entity.rows[0].id]
        );
        res.json({ success: true, identifier, role, count: history.rows.length, data: history.rows });
    } catch (err) { next(err); }
};
