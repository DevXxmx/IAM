const router = require('express').Router();
const ctrl = require('../controllers/search.controller');

router.get('/search', ctrl.globalSearch);
router.get('/stats', ctrl.getStats);
router.get('/stats/expiring-contracts', ctrl.getExpiringContracts);
router.get('/stats/dual-roles', ctrl.getDualRoles);
router.get('/history/:role/:identifier', ctrl.getStatusHistory);

module.exports = router;
