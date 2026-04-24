const express = require('express');
const router = express.Router();
const AdminController = require('../controllers/admin.controller');
const { protect } = require('../middleware/auth.middleware');

// In a real app, you would add another middleware to check if req.user.role is 'staff' and user.is_it_admin
// For now, no protection as requested
router.get('/locked-accounts', AdminController.getLockedAccounts);
router.post('/unlock-account', AdminController.unlockAccount);
router.get('/login-history', AdminController.getLoginHistory);

module.exports = router;
