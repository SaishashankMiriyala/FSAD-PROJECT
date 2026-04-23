const adminService = require('../services/adminService');

// Get all users
async function getAllUsers(req, res) {
  try {
    const { page = 1, limit = 20, search = '' } = req.query;
    const result = await adminService.getAllUsers(
      parseInt(page),
      parseInt(limit),
      search
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get users'
    });
  }
}

// Get user details
async function getUserDetails(req, res) {
  try {
    const { userId } = req.params;
    const user = await adminService.getUserDetails(parseInt(userId));

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('Get user details error:', error);
    res.status(404).json({
      success: false,
      message: error.message || 'User not found'
    });
  }
}

// Toggle user status
async function toggleUserStatus(req, res) {
  try {
    const { userId } = req.params;
    const { isActive } = req.body;

    await adminService.toggleUserStatus(parseInt(userId), isActive);

    res.json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`
    });
  } catch (error) {
    console.error('Toggle user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user status'
    });
  }
}

// Toggle user lock
async function toggleUserLock(req, res) {
  try {
    const { userId } = req.params;
    const { isLocked } = req.body;

    await adminService.toggleUserLock(parseInt(userId), isLocked);

    res.json({
      success: true,
      message: `User ${isLocked ? 'locked' : 'unlocked'} successfully`
    });
  } catch (error) {
    console.error('Toggle user lock error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user lock status'
    });
  }
}

// Reset user password
async function resetUserPassword(req, res) {
  try {
    const { userId } = req.params;
    const { newPassword } = req.body;

    await adminService.resetUserPassword(parseInt(userId), newPassword);

    res.json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset password'
    });
  }
}

// Get suspicious activities
async function getSuspiciousActivities(req, res) {
  try {
    const { days = 7 } = req.query;
    const activities = await adminService.getSuspiciousActivities(parseInt(days));

    res.json({
      success: true,
      data: activities
    });
  } catch (error) {
    console.error('Get suspicious activities error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get suspicious activities'
    });
  }
}

// Get failed logins
async function getFailedLogins(req, res) {
  try {
    const { hours = 24 } = req.query;
    const result = await adminService.getFailedLogins(parseInt(hours));

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Get failed logins error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get failed logins'
    });
  }
}

// Get system statistics
async function getSystemStats(req, res) {
  try {
    const stats = await adminService.getSystemStats();

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get system stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get system statistics'
    });
  }
}

// Get recent transactions
async function getRecentTransactions(req, res) {
  try {
    const { limit = 50 } = req.query;
    const transactions = await adminService.getRecentTransactions(parseInt(limit));

    res.json({
      success: true,
      data: transactions
    });
  } catch (error) {
    console.error('Get recent transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get recent transactions'
    });
  }
}

// Get audit logs
async function getAuditLogs(req, res) {
  try {
    const filters = {
      userId: req.query.userId,
      actionType: req.query.actionType,
      status: req.query.status,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      limit: parseInt(req.query.limit) || 100
    };

    const logs = await adminService.getAuditLogs(filters);

    res.json({
      success: true,
      data: logs
    });
  } catch (error) {
    console.error('Get audit logs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get audit logs'
    });
  }
}

// Block account
async function blockAccount(req, res) {
  try {
    const { userId, accountId } = req.params;
    const { reason } = req.body;

    await adminService.blockAccount(parseInt(userId), parseInt(accountId), reason);

    res.json({
      success: true,
      message: 'Account blocked successfully'
    });
  } catch (error) {
    console.error('Block account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to block account'
    });
  }
}

module.exports = {
  getAllUsers,
  getUserDetails,
  toggleUserStatus,
  toggleUserLock,
  resetUserPassword,
  getSuspiciousActivities,
  getFailedLogins,
  getSystemStats,
  getRecentTransactions,
  getAuditLogs,
  blockAccount
};
