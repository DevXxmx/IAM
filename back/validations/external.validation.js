const { body } = require('express-validator');

const externalRules = [
    body('category')
        .optional()
        .isIn(['contractor_vendor', 'alumni'])
        .withMessage('Invalid external category'),
];

module.exports = { externalRules };
