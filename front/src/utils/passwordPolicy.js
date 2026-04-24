/**
 * Client-side password policy checker (mirrors backend logic).
 * Used for real-time UI feedback — NOT a security gate (backend validates too).
 */
export const checkPasswordStrength = (password, personalInfo = {}) => {
    const checks = [
        {
            id: 'length',
            label: 'At least 8 characters',
            pass: password.length >= 8 && password.length <= 64,
        },
        {
            id: 'uppercase',
            label: 'Uppercase letter (A-Z)',
            pass: /[A-Z]/.test(password),
        },
        {
            id: 'lowercase',
            label: 'Lowercase letter (a-z)',
            pass: /[a-z]/.test(password),
        },
        {
            id: 'number',
            label: 'Number (0-9)',
            pass: /[0-9]/.test(password),
        },
        {
            id: 'special',
            label: 'Special character (!@#$%^&*)',
            pass: /[!@#$%^&*]/.test(password),
        },
    ];

    const complexityPassed = ['uppercase', 'lowercase', 'number', 'special']
        .filter(id => checks.find(c => c.id === id)?.pass).length;

    checks.push({
        id: 'complexity',
        label: `3 of 4 complexity categories (${complexityPassed}/4 met)`,
        pass: complexityPassed >= 3,
    });

    // Personal info checks
    const { firstName, lastName, email } = personalInfo;
    const lower = password.toLowerCase();

    if (firstName && firstName.length >= 3) {
        checks.push({
            id: 'no_firstname',
            label: 'Does not contain your first name',
            pass: !lower.includes(firstName.toLowerCase()),
        });
    }
    if (lastName && lastName.length >= 3) {
        checks.push({
            id: 'no_lastname',
            label: 'Does not contain your last name',
            pass: !lower.includes(lastName.toLowerCase()),
        });
    }
    if (email) {
        const username = email.split('@')[0].toLowerCase();
        if (username.length >= 3) {
            checks.push({
                id: 'no_username',
                label: 'Does not contain your email username',
                pass: !lower.includes(username),
            });
        }
    }

    const passed = checks.filter(c => c.pass).length;
    const total = checks.length;
    const score = Math.round((passed / total) * 100);

    let strength = 'Weak';
    let color = 'red';
    if (score >= 100) { strength = 'Strong'; color = 'emerald'; }
    else if (score >= 70) { strength = 'Good'; color = 'amber'; }
    else if (score >= 40) { strength = 'Fair'; color = 'orange'; }

    return { checks, score, strength, color, allPassed: passed === total };
};
