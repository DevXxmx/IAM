const { body } = require('express-validator');

const studentRules = [
    body('category').optional()
        .isIn(['undergraduate', 'continuing_education', 'phd_candidate', 'international_exchange'])
        .withMessage('Invalid student category'),
    body('entry_year').optional()
        .isInt({ min: 1900, max: 2100 })
        .withMessage('Invalid entry year'),
];

module.exports = { studentRules };
