const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { generateToken, generateRefreshToken } = require('../config/jwt');
const { sendOTPEmail } = require('../config/email');
const speakeasy = require('speakeasy');
const { v4: uuidv4 } = require('uuid');

class AuthService {
  // Register new user
  async register(userData) {
    const { email, password, firstName, lastName, phone } = userData;

    // Check if user already exists
    const [existingUsers] = await pool.execute(
      'SELECT user_id FROM users WHERE email = ?',
      [email]
    );

    if (existingUsers.length > 0) {
      throw new Error('Email already registered');
    }

    // Hash password
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user
    const [result] = await pool.execute(
      `INSERT INTO users (email, password_hash, first_name, last_name, phone)
       VALUES (?, ?, ?, ?, ?)`,
      [email, passwordHash, firstName, lastName, phone || null]
    );

    const userId = result.insertId;

    // Create default savings account
    const accountNumber = this.generateAccountNumber();
    await pool.execute(
      'INSERT INTO accounts (user_id, account_number, account_type, balance) VALUES (?, ?, ?, ?)',
      [userId, accountNumber, 'SAVINGS', 0.00]
    );

    // Log registration
    await this.logAudit(userId, 'REGISTER', 'SUCCESS', 'New user registered');

    return { userId, accountNumber };
  }

  // Login with password
  async login(email, password, ipAddress, userAgent) {
    const [users] = await pool.execute(
      `SELECT user_id, email, password_hash, first_name, last_name, is_active, is_locked,
              failed_login_attempts, locked_until
       FROM users WHERE email = ?`,
      [email]
    );

    if (!users.length) {
      throw new Error('Invalid email or password');
    }

    const user = users[0];

    // Check if account is locked
    if (user.is_locked) {
      if (user.locked_until && new Date(user.locked_until) > new Date()) {
        const minutesLeft = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
        throw new Error(`Account locked. Try again in ${minutesLeft} minutes`);
      } else {
        // Reset lock
        await pool.execute(
          'UPDATE users SET is_locked = FALSE, failed_login_attempts = 0, locked_until = NULL WHERE user_id = ?',
          [user.user_id]
        );
        user.is_locked = false;
        user.failed_login_attempts = 0;
      }
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      const maxAttempts = parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5;
      const newAttempts = (user.failed_login_attempts || 0) + 1;

      if (newAttempts >= maxAttempts) {
        const lockoutDuration = parseInt(process.env.LOCKOUT_DURATION) || 900000; // 15 min
        const lockedUntil = new Date(Date.now() + lockoutDuration);

        await pool.execute(
          `UPDATE users SET is_locked = TRUE, failed_login_attempts = ?, locked_until = ? WHERE user_id = ?`,
          [newAttempts, lockedUntil, user.user_id]
        );

        await this.logAudit(user.user_id, 'LOGIN', 'FAILURE', `Account locked after ${newAttempts} failed attempts`, ipAddress);

        throw new Error(`Too many failed attempts. Account locked for 15 minutes`);
      }

      await pool.execute(
        'UPDATE users SET failed_login_attempts = ? WHERE user_id = ?',
        [newAttempts, user.user_id]
      );

      await this.logAudit(user.user_id, 'LOGIN', 'FAILURE', `Failed attempt ${newAttempts}`, ipAddress);

      throw new Error(`Invalid email or password (${maxAttempts - newAttempts} attempts remaining)`);
    }

    // Reset failed attempts on successful login
    await pool.execute(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE user_id = ?',
      [user.user_id]
    );

    // Generate tokens
    const token = generateToken({ userId: user.user_id, type: 'access' });
    const refreshToken = generateRefreshToken({ userId: user.user_id, type: 'refresh' });

    // Store session
    const expiresAt = new Date(Date.now() + (parseInt(process.env.SESSION_TIMEOUT) || 3600000));
    await pool.execute(
      `INSERT INTO user_sessions (user_id, session_token, refresh_token, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [user.user_id, token, refreshToken, ipAddress, userAgent, expiresAt]
    );

    await this.logAudit(user.user_id, 'LOGIN', 'SUCCESS', 'User logged in successfully', ipAddress);

    // Check if MFA is enabled
    const [mfaRecords] = await pool.execute(
      'SELECT mfa_type, is_enabled FROM user_mfa WHERE user_id = ? AND is_enabled = TRUE',
      [user.user_id]
    );

    return {
      user: {
        userId: user.user_id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name
      },
      token,
      refreshToken,
      mfaRequired: mfaRecords.length > 0,
      mfaType: mfaRecords.length > 0 ? mfaRecords[0].mfa_type : null
    };
  }

  // Logout
  async logout(userId, token) {
    await pool.execute(
      'UPDATE user_sessions SET is_valid = FALSE WHERE user_id = ? AND session_token = ?',
      [userId, token]
    );

    await this.logAudit(userId, 'LOGOUT', 'SUCCESS', 'User logged out');
  }

  // Refresh token
  async refreshToken(refreshToken) {
    const decoded = require('../config/jwt').verifyToken(refreshToken);

    if (!decoded || decoded.type !== 'refresh') {
      throw new Error('Invalid refresh token');
    }

    // Verify session exists
    const [sessions] = await pool.execute(
      'SELECT user_id FROM user_sessions WHERE refresh_token = ? AND is_valid = TRUE AND expires_at > NOW()',
      [refreshToken]
    );

    if (!sessions.length) {
      throw new Error('Session expired or invalid');
    }

    const newToken = generateToken({ userId: decoded.userId, type: 'access' });

    return newToken;
  }

  // Generate and send OTP
  async generateAndSendOTP(userId, type = 'LOGIN') {
    const [users] = await pool.execute('SELECT email FROM users WHERE user_id = ?', [userId]);

    if (!users.length) {
      throw new Error('User not found');
    }

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Invalidate previous OTPs
    await pool.execute(
      'UPDATE otp_codes SET is_used = TRUE WHERE user_id = ? AND otp_type = ? AND is_used = FALSE',
      [userId, type]
    );

    // Store new OTP
    await pool.execute(
      'INSERT INTO otp_codes (user_id, otp_code, otp_type, expires_at) VALUES (?, ?, ?, ?)',
      [userId, otpCode, type, expiresAt]
    );

    // Send email
    const emailResult = await sendOTPEmail(users[0].email, otpCode, type.toLowerCase());

    if (!emailResult.success) {
      throw new Error('Failed to send OTP email');
    }

    return { success: true, message: 'OTP sent successfully' };
  }

  // Verify OTP
  async verifyOTP(userId, otp, type = 'LOGIN') {
    const [otpRecords] = await pool.execute(
      `SELECT otp_id FROM otp_codes
       WHERE user_id = ? AND otp_code = ? AND otp_type = ?
       AND is_used = FALSE AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [userId, otp, type]
    );

    if (!otpRecords.length) {
      throw new Error('Invalid or expired OTP');
    }

    // Mark OTP as used
    await pool.execute(
      'UPDATE otp_codes SET is_used = TRUE WHERE otp_id = ?',
      [otpRecords[0].otp_id]
    );

    return { success: true, message: 'OTP verified successfully' };
  }

  // Setup TOTP (Authenticator App)
  async setupTOTP(userId) {
    const [users] = await pool.execute('SELECT email FROM users WHERE user_id = ?', [userId]);

    if (!users.length) {
      throw new Error('User not found');
    }

    const secret = speakeasy.generateSecret({
      name: `Secure Bank (${users[0].email})`,
      issuer: 'Secure Bank',
      length: 20
    });

    // Store secret
    await pool.execute(
      `INSERT INTO user_mfa (user_id, mfa_type, secret_key, is_enabled)
       VALUES (?, 'TOTP', ?, FALSE)
       ON DUPLICATE KEY UPDATE secret_key = ?, is_enabled = FALSE`,
      [userId, secret.base32, secret.base32]
    );

    return {
      secret: secret.base32,
      otpauthUrl: secret.otpauth_url
    };
  }

  // Enable TOTP
  async enableTOTP(userId, token) {
    const verified = speakeasy.totp.verify({
      secret: token,
      encoding: 'base32',
      window: 1
    });

    if (!verified) {
      throw new Error('Invalid TOTP token');
    }

    await pool.execute(
      'UPDATE user_mfa SET is_enabled = TRUE WHERE user_id = ? AND mfa_type = ?',
      [userId, 'TOTP']
    );

    return { success: true, message: 'TOTP enabled successfully' };
  }

  // Disable MFA
  async disableMFA(userId, mfaType) {
    await pool.execute(
      'DELETE FROM user_mfa WHERE user_id = ? AND mfa_type = ?',
      [userId, mfaType]
    );

    return { success: true, message: 'MFA disabled successfully' };
  }

  // Get MFA status
  async getMFAStatus(userId) {
    const [mfaRecords] = await pool.execute(
      'SELECT mfa_type, is_enabled FROM user_mfa WHERE user_id = ?',
      [userId]
    );

    return mfaRecords;
  }

  // Generate account number
  generateAccountNumber() {
    return 'SB' + Math.floor(100000000 + Math.random() * 900000000).toString();
  }

  // Log audit
  async logAudit(userId, action, status, details = null, ipAddress = null, userAgent = null) {
    try {
      await pool.execute(
        `INSERT INTO audit_logs (user_id, action, action_type, ip_address, user_agent, status, details)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, action, action, ipAddress, userAgent, status, details]
      );
    } catch (error) {
      console.error('Audit log failed:', error);
    }
  }

  // Get user account
  async getUserAccount(userId) {
    const [accounts] = await pool.execute(
      `SELECT a.*, u.first_name, u.last_name
       FROM accounts a
       JOIN users u ON a.user_id = u.user_id
       WHERE a.user_id = ? AND a.is_active = TRUE`,
      [userId]
    );

    return accounts;
  }

  // Password reset request
  async requestPasswordReset(email) {
    const [users] = await pool.execute('SELECT user_id FROM users WHERE email = ?', [email]);

    if (!users.length) {
      // Don't reveal if email exists
      return { success: true, message: 'If email exists, reset instructions will be sent' };
    }

    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await pool.execute(
      `INSERT INTO password_resets (user_id, token, expires_at) VALUES (?, ?, ?)`,
      [users[0].user_id, token, expiresAt]
    );

    // In production, send email with reset link
    // await sendPasswordResetEmail(email, token);

    return { success: true, message: 'Password reset instructions sent to email' };
  }

  // Reset password
  async resetPassword(token, newPassword) {
    const [resets] = await pool.execute(
      `SELECT user_id FROM password_resets
       WHERE token = ? AND is_used = FALSE AND expires_at > NOW()`,
      [token]
    );

    if (!resets.length) {
      throw new Error('Invalid or expired reset token');
    }

    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
    const passwordHash = await bcrypt.hash(newPassword, saltRounds);

    await pool.execute('UPDATE users SET password_hash = ? WHERE user_id = ?', [
      passwordHash,
      resets[0].user_id
    ]);

    await pool.execute('UPDATE password_resets SET is_used = TRUE WHERE token = ?', [token]);

    // Invalidate all sessions
    await pool.execute('UPDATE user_sessions SET is_valid = FALSE WHERE user_id = ?', [resets[0].user_id]);

    return { success: true, message: 'Password reset successfully' };
  }
}

module.exports = new AuthService();
