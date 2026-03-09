const router = require('express').Router();
const ctrl = require('../controllers/staff.controller');
const { personRules, statusRules } = require('../validations/person.validation');
const { staffRules } = require('../validations/staff.validation');
const validate = require('../middleware/validate');

router.get('/', ctrl.getAll);
router.get('/:identifier', ctrl.getByIdentifier);
router.post('/', [...personRules, ...staffRules], validate, ctrl.create);
router.post('/add-role/:person_id', staffRules, validate, ctrl.addRole);
router.put('/:identifier', staffRules, validate, ctrl.update);
router.patch('/:identifier/status', statusRules, validate, ctrl.updateStatus);

module.exports = router;
