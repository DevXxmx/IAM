const { body } = require('express-validator');

const staffRules = [
    body('category').optional()
        .isIn(['administrative', 'technical', 'temporary'])
        .withMessage('Invalid staff category'),
];

module.exports = { staffRules };
