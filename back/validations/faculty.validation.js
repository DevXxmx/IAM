const { body } = require('express-validator');

const facultyRules = [
    body('category').optional()
        .isIn(['tenured', 'adjunct_part_time', 'visiting_researcher'])
        .withMessage('Invalid faculty category'),
];

module.exports = { facultyRules };
