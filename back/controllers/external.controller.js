const ExternalModel = require('../models/External.model');

exports.getAll = async (req, res, next) => {
    try {
        const result = await ExternalModel.findAll(req.query);
        res.json({ success: true, count: result.rows.length, data: result.rows });
    } catch (err) { next(err); }
};

exports.getByIdentifier = async (req, res, next) => {
    try {
        const member = await ExternalModel.findByIdentifier(req.params.identifier);
        if (!member) return res.status(404).json({ success: false, message: 'External member not found' });
        res.json({ success: true, data: member });
    } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
    try {
        const result = await ExternalModel.create(req.body);
        if (result.conflict === 'duplicate')
            return res.status(409).json({ success: false, message: 'A person with this name and date of birth already exists', existing_id: result.existing_id });
        if (result.conflict === 'unique')
            return res.status(409).json({ success: false, field: result.field, message: result.message });
        res.status(201).json({ success: true, message: `External account created with ID ${result.data.identifier}`, data: result.data });
    } catch (err) { next(err); }
};

exports.addRole = async (req, res, next) => {
    try {
        const result = await ExternalModel.addRole(req.params.person_id, req.body);
        if (result.notFound)
            return res.status(404).json({ success: false, message: 'Person not found' });
        if (result.conflict === 'duplicate')
            return res.status(409).json({ success: false, message: 'This person is already enrolled as an external member' });
        res.status(201).json({ success: true, message: `External role added with ID ${result.identifier}`, data: result.data });
    } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
    try {
        const updated = await ExternalModel.update(req.params.identifier, req.body);
        if (!updated) return res.status(404).json({ success: false, message: 'External member not found' });
        res.json({ success: true, data: updated });
    } catch (err) { next(err); }
};

exports.updateStatus = async (req, res, next) => {
    try {
        const result = await ExternalModel.updateStatus(req.params.identifier, req.body);
        if (result.notFound)
            return res.status(404).json({ success: false, message: 'External member not found' });
        if (result.invalidTransition)
            return res.status(400).json({ success: false, message: `Transition from '${result.old_status}' to '${req.body.status}' is not allowed`, allowed_next: result.allowed });
        res.json({ success: true, message: `Status changed from '${result.data.old_status}' to '${result.data.new_status}'`, data: result.data });
    } catch (err) { next(err); }
};
