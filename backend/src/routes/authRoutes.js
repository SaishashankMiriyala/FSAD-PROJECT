const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authMiddleware } = require('../middleware/auth');
const { registerValidation, loginValidation, otpValidation } = require('../middleware/validator');
const { loginLimiter } = require('../middleware/rateLimiter');

// Public routes
router.post('/register', registerValidation, authController.register);
router.post('/login', loginLimiter, loginValidation, authController.login);
router.post('/refresh-token', authController.refreshToken);
router.post('/request-password-reset', authController.requestPasswordReset);
router.post('/reset-password', authController.resetPassword);

// Protected routes
router.post('/logout', authMiddleware, authController.logout);
router.post('/generate-otp', authMiddleware, authController.generateOTP);
router.post('/verify-otp', authMiddleware, otpValidation, authController.verifyOTP);
router.post('/mfa/setup-totp', authMiddleware, authController.setupTOTP);
router.post('/mfa/enable-totp', authMiddleware, authController.enableTOTP);
router.post('/mfa/disable', authMiddleware, authController.disableMFA);
router.get('/mfa/status', authMiddleware, authController.getMFAStatus);
router.get('/profile', authMiddleware, authController.getProfile);

module.exports = router;
