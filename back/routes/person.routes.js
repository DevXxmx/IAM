const router = require('express').Router();
const ctrl = require('../controllers/person.controller');
const { personRules, statusRules } = require('../validations/person.validation');
const validate = require('../middleware/validate');

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.post('/', personRules, validate, ctrl.create);
router.put('/:id', personRules, validate, ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
