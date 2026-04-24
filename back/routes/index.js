const router = require('express').Router();

// Mount each resource's router at its base path
router.use('/persons', require('./person.routes'));
router.use('/students', require('./student.routes'));
router.use('/faculty', require('./faculty.routes'));
router.use('/staff', require('./staff.routes'));
router.use('/external', require('./external.routes'));

// Auth routes
router.use('/auth', require('./auth.routes'));

// Admin routes
router.use('/admin', require('./admin.routes'));

// Search, stats, and history live at /api directly
router.use('/', require('./search.routes'));

module.exports = router;