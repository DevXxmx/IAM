const { body } = require('express-validator');

/** Base rules applied to every person (create + update) */
const personRules = [
    body('first_name').trim().isLength({ min: 2 }).withMessage('First name must be at least 2 characters')
        .matches(/^[a-zA-ZÀ-ÿ\s'\-]+$/).withMessage('First name must not contain numbers or special characters'),
    body('last_name').trim().isLength({ min: 2 }).withMessage('Last name must be at least 2 characters')
        .matches(/^[a-zA-ZÀ-ÿ\s'\-]+$/).withMessage('Last name must not contain numbers or special characters'),
    body('date_of_birth').isDate().withMessage('Invalid date of birth')
        .custom(v => new Date(v) < new Date()).withMessage('Date of birth cannot be in the future'),
    body('email').isEmail().withMessage('Invalid email address'),
    body('phone_number').optional()
        .matches(/^0[567]\d{8}$/).withMessage('Phone must be 10 digits and start with 05, 06, or 07'),
    body('gender').optional().isIn(['Male', 'Female']).withMessage('Gender must be Male or Female'),
];

/** Status lifecycle rules — used by all PATCH /:identifier/status routes */
const statusRules = [
    body('status')
        .isIn(['pending', 'active', 'suspended', 'inactive', 'archived'])
        .withMessage('Invalid status value'),
];

module.exports = { personRules, statusRules };
