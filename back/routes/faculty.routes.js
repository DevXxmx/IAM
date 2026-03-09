const router = require('express').Router();
const ctrl = require('../controllers/faculty.controller');
const { personRules, statusRules } = require('../validations/person.validation');
const { facultyRules } = require('../validations/faculty.validation');
const validate = require('../middleware/validate');

router.get('/', ctrl.getAll);
router.get('/:identifier', ctrl.getByIdentifier);
router.post('/', [...personRules, ...facultyRules], validate, ctrl.create);
router.post('/add-role/:person_id', facultyRules, validate, ctrl.addRole);
router.put('/:identifier', facultyRules, validate, ctrl.update);
router.patch('/:identifier/status', statusRules, validate, ctrl.updateStatus);

module.exports = router;
