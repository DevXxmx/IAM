const router = require('express').Router();
const ctrl = require('../controllers/external.controller');
const { personRules, statusRules } = require('../validations/person.validation');
const { externalRules } = require('../validations/external.validation');
const validate = require('../middleware/validate');

router.get('/', ctrl.getAll);
router.get('/:identifier', ctrl.getByIdentifier);
router.post('/', [...personRules, ...externalRules], validate, ctrl.create);
router.post('/add-role/:person_id', externalRules, validate, ctrl.addRole);
router.put('/:identifier', externalRules, validate, ctrl.update);
router.patch('/:identifier/status', statusRules, validate, ctrl.updateStatus);

module.exports = router;
