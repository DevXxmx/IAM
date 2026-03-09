const router = require('express').Router();
const ctrl = require('../controllers/student.controller');
const { personRules, statusRules } = require('../validations/person.validation');
const { studentRules } = require('../validations/student.validation');
const validate = require('../middleware/validate');

router.get('/', ctrl.getAll);
router.get('/:identifier', ctrl.getByIdentifier);
router.post('/', [...personRules, ...studentRules], validate, ctrl.create);
router.post('/add-role/:person_id', studentRules, validate, ctrl.addRole);
router.put('/:identifier', studentRules, validate, ctrl.update);
router.patch('/:identifier/status', statusRules, validate, ctrl.updateStatus);

module.exports = router;
