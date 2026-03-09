const PersonModel = require('../models/Person.model');

exports.getAll = async (req, res, next) => {
    try {
        const result = await PersonModel.findAll(req.query);
        res.json({ success: true, count: result.rows.length, data: result.rows });
    } catch (err) { next(err); }
};

exports.getById = async (req, res, next) => {
    try {
        const person = await PersonModel.findById(req.params.id);
        if (!person) return res.status(404).json({ success: false, message: 'Person not found' });
        res.json({ success: true, data: person });
    } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
    try {
        const result = await PersonModel.create(req.body);
        if (result.conflict === 'duplicate')
            return res.status(409).json({ success: false, message: 'A person with this name and date of birth already exists', existing_id: result.existing_id });
        if (result.conflict === 'unique')
            return res.status(409).json({ success: false, field: result.field, message: result.message });
        res.status(201).json({ success: true, data: result.data });
    } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
    try {
        const result = await PersonModel.update(req.params.id, req.body);
        if (result.conflict === 'unique')
            return res.status(409).json({ success: false, field: result.field, message: result.message });
        if (!result.data)
            return res.status(404).json({ success: false, message: 'Person not found' });
        res.json({ success: true, data: result.data });
    } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
    try {
        const deleted = await PersonModel.remove(req.params.id);
        if (!deleted) return res.status(404).json({ success: false, message: 'Person not found' });
        res.json({ success: true, message: `${deleted.first_name} ${deleted.last_name} deleted` });
    } catch (err) { next(err); }
};
