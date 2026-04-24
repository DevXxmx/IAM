/**
 * Password Policy Validator
 * Checks length, complexity, and personal info constraints.
 * History check (last 5) is done separately in the controller using bcrypt.
 */

/**
 * Validate password against all policy rules.
 * @param {string} password
 * @param {{ firstName, lastName, email, dateOfBirth }} personalInfo
 * @returns {{ valid: boolean, errors: string[] }}
 */
const validatePassword = (password, personalInfo = {}) => {
    const errors = [];

    // 1. Length
    if (password.length < 8) errors.push('Password must be at least 8 characters long.');
    if (password.length > 64) errors.push('Password must not exceed 64 characters.');

    // 2. Complexity — must meet 3 of 4 categories
    const categories = [
        { test: /[A-Z]/, name: 'uppercase letter (A-Z)' },
        { test: /[a-z]/, name: 'lowercase letter (a-z)' },
        { test: /[0-9]/, name: 'number (0-9)' },
        { test: /[!@#$%^&*]/, name: 'special character (!@#$%^&*)' },
    ];
    const passed = categories.filter(c => c.test.test(password));
    if (passed.length < 3) {
        const failing = categories.filter(c => !c.test.test(password)).map(c => c.name);
        errors.push(`Password must contain at least 3 of: uppercase, lowercase, numbers, special characters. Missing: ${failing.join(', ')}.`);
    }

    // 3. Personal info checks
    const { firstName, lastName, email, dateOfBirth } = personalInfo;
    const lower = password.toLowerCase();

    if (firstName && firstName.length >= 3 && lower.includes(firstName.toLowerCase())) {
        errors.push('Password must not contain your first name.');
    }
    if (lastName && lastName.length >= 3 && lower.includes(lastName.toLowerCase())) {
        errors.push('Password must not contain your last name.');
    }
    if (email) {
        const username = email.split('@')[0].toLowerCase();
        if (username.length >= 3 && lower.includes(username)) {
            errors.push('Password must not contain your username (email prefix).');
        }
    }
    if (dateOfBirth) {
        const dob = new Date(dateOfBirth);
        if (!isNaN(dob)) {
            const dd = String(dob.getDate()).padStart(2, '0');
            const mm = String(dob.getMonth() + 1).padStart(2, '0');
            const yyyy = String(dob.getFullYear());
            const yy = yyyy.slice(2);
            // Check common date format patterns
            const dobPatterns = [
                `${dd}${mm}${yyyy}`, `${yyyy}${mm}${dd}`,
                `${dd}${mm}${yy}`, `${yy}${mm}${dd}`,
                `${mm}${dd}${yyyy}`, `${dd}-${mm}-${yyyy}`,
            ];
            if (dobPatterns.some(p => lower.includes(p))) {
                errors.push('Password must not contain your date of birth.');
            }
        }
    }

    return { valid: errors.length === 0, errors };
};

module.exports = { validatePassword };
