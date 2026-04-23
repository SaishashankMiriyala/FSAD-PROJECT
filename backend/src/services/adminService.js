const { pool } = require('../config/database');
const bcrypt = require('bcryptjs');

class AdminService {
  // Get all users (with pagination)
  async getAllUsers(page = 1, limit = 20, search = '') {
    const offset = (page - 1) * limit;
    let query = `
      SELECT u.user_id, u.email, u.first_name, u.last_name, u.phone,
             u.is_active, u.is_locked, u.failed_login_attempts, u.created_at,
             COUNT(DISTINCT a.account_id) as account_count,
             COALESCE(SUM(a.balance), 0) as total_balance
      FROM users u
      LEFT JOIN accounts a ON u.user_id = a.user_id AND a.is_active = TRUE
      WHERE u.email != 'admin@securebank.com'
    `;

    const params = [];

    if (search) {
      query += ` AND (u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ?)`;
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    query += ` GROUP BY u.user_id ORDER BY u.created_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const [users] = await pool.execute(query, params);

    // Get total count
    let countQuery = `
      SELECT COUNT(DISTINCT u.user_id) as total FROM users u
      WHERE u.email != 'admin@securebank.com'
    `;

    if (search) {
      countQuery += ` AND (u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ?)`;
      const searchPattern = `%${search}%`;
      const [countResult] = await pool.execute(countQuery, [searchPattern, searchPattern, searchPattern]);
      return { users, total: countResult[0].total, page, limit };
    }

    const [countResult] = await pool.execute(countQuery);
    return { users, total: countResult[0].total, page, limit };
  }

  // Get user details
  async getUserDetails(userId) {
    const [users] = await pool.execute(
      `SELECT u.*, COUNT(DISTINCT a.account_id) as account_count,
              COALESCE(SUM(a.balance), 0) as total_balance
       FROM users u
       LEFT JOIN accounts a ON u.user_id = a.user_id AND a.is_active = TRUE
       WHERE u.user_id = ?
       GROUP BY u.user_id`,
      [userId]
    );

    if (!users.length) {
      throw new Error('User not found');
    }

    const user = users[0];

    // Get accounts
    const [accounts] = await pool.execute(
      'SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    // Get recent transactions
    const [transactions] = await pool.execute(
      `SELECT th.* FROM transaction_history th
       WHERE th.user_id = ?
       ORDER BY th.created_at DESC LIMIT 10`,
      [userId]
    );

    // Get audit logs
    const [auditLogs] = await pool.execute(
      `SELECT * FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
      [userId]
    );

    // Get MFA status
    const [mfaRecords] = await pool.execute(
      'SELECT mfa_type, is_enabled FROM user_mfa WHERE user_id = ?',
      [userId]
    );

    return {
      ...user,
      accounts,
      recentTransactions: transactions,
      auditLogs,
      mfaEnabled: mfaRecords.filter(m => m.is_enabled)
    };
  }

  // Activate/Deactivate user
  async toggleUserStatus(userId, isActive) {
    await pool.execute(
      'UPDATE users SET is_active = ? WHERE user_id = ?',
      [isActive, userId]
    );

    const action = isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER';
    await this.logAdminAction('admin@securebank.com', action, `User ${userId} status changed to ${isActive}`);

    return { success: true, message: `User ${isActive ? 'activated' : 'deactivated'} successfully` };
  }

  // Lock/Unlock user
  async toggleUserLock(userId, isLocked) {
    await pool.execute(
      `UPDATE users SET is_locked = ?, failed_login_attempts = 0, locked_until = NULL
       WHERE user_id = ?`,
      [isLocked, userId]
    );

    const action = isLocked ? 'LOCK_USER' : 'UNLOCK_USER';
    await this.logAdminAction('admin@securebank.com', action, `User ${userId} lock status changed to ${isLocked}`);

    return { success: true, message: `User ${isLocked ? 'locked' : 'unlocked'} successfully` };
  }

  // Reset user password
  async resetUserPassword(userId, newPassword) {
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(newPassword, saltRounds);

    await pool.execute(
      'UPDATE users SET password_hash = ? WHERE user_id = ?',
      [passwordHash, userId]
    );

    // Invalidate all sessions
    await pool.execute(
      'UPDATE user_sessions SET is_valid = FALSE WHERE user_id = ?',
      [userId]
    );

    await this.logAdminAction('admin@securebank.com', 'PASSWORD_RESET', `Admin reset password for user ${userId}`);

    return { success: true, message: 'Password reset successfully. User must login with new password.' };
  }

  // Get suspicious activities
  async getSuspiciousActivities(days = 7) {
    const [activities] = await pool.execute(
      `SELECT al.*, u.email, u.first_name, u.last_name
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.user_id
       WHERE al.status = 'SUSPICIOUS' OR al.action_type = 'LOGIN' AND al.status = 'FAILURE'
       AND al.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY al.created_at DESC
       LIMIT 100`,
      [days]
    );

    return activities;
  }

  // Get failed login attempts
  async getFailedLogins(hours = 24) {
    const [logins] = await pool.execute(
      `SELECT al.*, u.email, u.first_name, u.last_name, al.ip_address
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.user_id
       WHERE al.action_type = 'LOGIN' AND al.status = 'FAILURE'
       AND al.created_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)
       ORDER BY al.created_at DESC`,
      [hours]
    );

    // Group by IP for potential brute force detection
    const ipCounts = {};
    logins.forEach(login => {
      if (login.ip_address) {
        ipCounts[login.ip_address] = (ipCounts[login.ip_address] || 0) + 1;
      }
    });

    const suspiciousIPs = Object.entries(ipCounts)
      .filter(([_, count]) => count >= 5)
      .map(([ip, count]) => ({ ip, count }));

    return { failedLogins: logins, suspiciousIPs };
  }

  // Get system statistics
  async getSystemStats() {
    const [stats] = await pool.execute(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE is_active = TRUE) as active_users,
        (SELECT COUNT(*) FROM users WHERE is_locked = TRUE) as locked_users,
        (SELECT COUNT(*) FROM accounts WHERE is_active = TRUE) as total_accounts,
        (SELECT COALESCE(SUM(balance), 0) FROM accounts WHERE is_active = TRUE) as total_deposits,
        (SELECT COUNT(*) FROM transactions WHERE DATE(created_at) = CURDATE()) as today_transactions,
        (SELECT COALESCE(SUM(amount), 0) FROM transactions
         WHERE transaction_type = 'TRANSFER_OUT' AND DATE(created_at) = CURDATE()) as today_transfer_volume,
        (SELECT COUNT(*) FROM audit_logs WHERE DATE(created_at) = CURDATE()) as today_audit_logs,
        (SELECT COUNT(*) FROM audit_logs WHERE status = 'FAILURE' AND DATE(created_at) = CURDATE()) as today_failures
    `);

    return stats[0];
  }

  // Get recent transactions (admin view)
  async getRecentTransactions(limit = 50) {
    const [transactions] = await pool.execute(
      `SELECT t.*,
              fa.account_number as from_account,
              ta.account_number as to_account,
              fu.first_name as from_holder_first,
              fu.last_name as from_holder_last,
              tu.first_name as to_holder_first,
              tu.last_name as to_holder_last
       FROM transactions t
       LEFT JOIN accounts fa ON t.from_account_id = fa.account_id
       LEFT JOIN accounts ta ON t.to_account_id = ta.account_id
       LEFT JOIN users fu ON fa.user_id = fu.user_id
       LEFT JOIN users tu ON ta.user_id = tu.user_id
       ORDER BY t.created_at DESC
       LIMIT ?`,
      [limit]
    );

    return transactions;
  }

  // Get audit logs
  async getAuditLogs(filters = {}) {
    const { userId, actionType, status, startDate, endDate, limit = 100 } = filters;

    let query = `SELECT al.*, u.email, u.first_name, u.last_name FROM audit_logs al
                 LEFT JOIN users u ON al.user_id = u.user_id WHERE 1=1`;
    const params = [];

    if (userId) {
      query += ' AND al.user_id = ?';
      params.push(userId);
    }

    if (actionType) {
      query += ' AND al.action_type = ?';
      params.push(actionType);
    }

    if (status) {
      query += ' AND al.status = ?';
      params.push(status);
    }

    if (startDate) {
      query += ' AND al.created_at >= ?';
      params.push(startDate);
    }

    if (endDate) {
      query += ' AND al.created_at <= ?';
      params.push(endDate);
    }

    query += ' ORDER BY al.created_at DESC LIMIT ?';
    params.push(limit);

    const [logs] = await pool.execute(query, params);

    return logs;
  }

  // Log admin action
  async logAdminAction(adminEmail, action, details) {
    const [admins] = await pool.execute('SELECT user_id FROM users WHERE email = ?', [adminEmail]);

    try {
      await pool.execute(
        `INSERT INTO audit_logs (user_id, action, action_type, status, details)
         VALUES (?, ?, ?, 'SUCCESS', ?)`,
        [admins.length ? admins[0].user_id : null, action, action, details]
      );
    } catch (error) {
      console.error('Failed to log admin action:', error);
    }
  }

  // Block account
  async blockAccount(userId, accountId, reason) {
    await pool.execute(
      'UPDATE accounts SET is_active = FALSE WHERE account_id = ? AND user_id = ?',
      [accountId, userId]
    );

    await this.logAdminAction('admin@securebank.com', 'BLOCK_ACCOUNT', `Account ${accountId} blocked. Reason: ${reason}`);

    return { success: true, message: 'Account blocked successfully' };
  }

  // Create admin user
  async createAdminUser(adminData) {
    const { email, password, firstName, lastName } = adminData;

    const [existing] = await pool.execute('SELECT user_id FROM users WHERE email = ?', [email]);

    if (existing.length > 0) {
      throw new Error('Email already exists');
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const [result] = await pool.execute(
      `INSERT INTO users (email, password_hash, first_name, last_name) VALUES (?, ?, ?, ?)`,
      [email, passwordHash, firstName, lastName]
    );

    return { success: true, userId: result.insertId };
  }
}

module.exports = new AdminService();
