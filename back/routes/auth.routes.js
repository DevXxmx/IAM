const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/auth.controller');

// Initiate login (email + type)
router.post('/login/initiate', AuthController.initiateLogin);

// Login with password (normal login)
router.post('/login/password', AuthController.loginWithPassword);

// Verify OTP
router.post('/verify-otp', AuthController.verifyOTP);

// Set Password
router.post('/set-password', AuthController.setPassword);

// Verify Security Question (L4 only)
router.post('/verify-security-question', AuthController.verifySecurityQuestion);

// Password Reset Flow
router.post('/forgot-password', AuthController.forgotPassword);
router.post('/reset-password', AuthController.resetPassword);

module.exports = router;
