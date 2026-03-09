const pool = require('../config/db');

/**
 * Check that email/phone are not already used by another person.
 * Pass excludeId to allow the same person to keep their own email/phone on update.
 * Returns { field, message } on conflict, or null if all clear.
 */
async function checkUnique(client, email, phone, excludeId = null) {
    if (email) {
        const q = excludeId
            ? `SELECT id FROM person WHERE LOWER(email) = LOWER($1) AND id <> $2`
            : `SELECT id FROM person WHERE LOWER(email) = LOWER($1)`;
        const r = await client.query(q, excludeId ? [email, excludeId] : [email]);
        if (r.rows.length > 0)
            return { field: 'email', message: 'This email address is already registered to another person' };
    }
    if (phone) {
        const q = excludeId
            ? `SELECT id FROM person WHERE phone_number = $1 AND id <> $2`
            : `SELECT id FROM person WHERE phone_number = $1`;
        const r = await client.query(q, excludeId ? [phone, excludeId] : [phone]);
        if (r.rows.length > 0)
            return { field: 'phone_number', message: 'This phone number is already registered to another person' };
    }
    return null;
}

/**
 * Check that no other person has the same name + date of birth.
 * Returns the existing id on conflict, or null if all clear.
 */
async function checkDuplicate(client, firstName, lastName, dob) {
    const r = await client.query(
        `SELECT id FROM person
         WHERE LOWER(first_name) = LOWER($1)
           AND LOWER(last_name)  = LOWER($2)
           AND date_of_birth     = $3`,
        [firstName, lastName, dob]
    );
    return r.rows.length > 0 ? r.rows[0].id : null;
}

/**
 * Generate an identifier via the database function.
 * prefix: 'STU' | 'PHD' | 'FAC' | 'STF' | 'EXT'
 */
async function generateIdentifier(client, prefix, year) {
    const r = await client.query(
        `SELECT fn_generate_identifier($1, $2) AS identifier`,
        [prefix, year]
    );
    return r.rows[0].identifier;
}

/**
 * Build a reusable WHERE clause for the global search.
 * tableAlias: the SQL alias for the role table (s, f, sm, e)
 */
function buildSearchConditions(tableAlias, q, status, year) {
    const params = [`%${q}%`];
    let where = `WHERE (
        p.first_name ILIKE $1 OR
        p.last_name  ILIKE $1 OR
        p.email      ILIKE $1 OR
        ${tableAlias}.identifier ILIKE $1
    )`;
    if (status) {
        params.push(status);
        where += ` AND ${tableAlias}.status = $${params.length}::account_status`;
    }
    if (year) {
        params.push(parseInt(year));
        where += ` AND ${tableAlias}.entry_year = $${params.length}`;
    }
    return { where, params };
}

/** Allowed status lifecycle transitions (shared across all roles) */
const STATUS_TRANSITIONS = {
    pending: ['active'],
    active: ['suspended', 'inactive'],
    suspended: ['active'],
    inactive: ['archived'],
    archived: [],
};

module.exports = { checkUnique, checkDuplicate, generateIdentifier, buildSearchConditions, STATUS_TRANSITIONS };
