const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

// All admin routes require authentication and admin privileges
router.use(authMiddleware);
router.use(adminMiddleware);

router.get('/users', adminController.getAllUsers);
router.get('/users/:userId', adminController.getUserDetails);
router.put('/users/:userId/status', adminController.toggleUserStatus);
router.put('/users/:userId/lock', adminController.toggleUserLock);
router.post('/users/:userId/reset-password', adminController.resetUserPassword);
router.get('/suspicious-activities', adminController.getSuspiciousActivities);
router.get('/failed-logins', adminController.getFailedLogins);
router.get('/stats', adminController.getSystemStats);
router.get('/transactions', adminController.getRecentTransactions);
router.get('/audit-logs', adminController.getAuditLogs);
router.post('/users/:userId/accounts/:accountId/block', adminController.blockAccount);

module.exports = router;
