const { validationResult } = require('express-validator');

/**
 * Middleware: runs after express-validator rules.
 * Returns 400 with a list of field errors if validation failed.
 */
const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            errors: errors.array().map(e => ({ field: e.path, message: e.msg }))
        });
    }
    next();
};

module.exports = validate;
