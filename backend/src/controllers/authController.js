const authService = require('../services/authService');
const { loginLimiter, otpLimiter } = require('../middleware/rateLimiter');

// Register new user
async function register(req, res) {
  try {
    const { email, password, firstName, lastName, phone } = req.body;

    const result = await authService.register({
      email,
      password,
      firstName,
      lastName,
      phone
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful. Please login.',
      data: result
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Registration failed'
    });
  }
}

// Login
async function login(req, res) {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'] || '';
    const { email, password } = req.body;

    const result = await authService.login(email, password, ipAddress, userAgent);

    res.json({
      success: true,
      message: 'Login successful',
      data: result
    });
  } catch (error) {
    console.error('Login error:', error);
    const status = error.message.includes('locked') ? 403 : 401;
    res.status(status).json({
      success: false,
      message: error.message || 'Login failed'
    });
  }
}

// Logout
async function logout(req, res) {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    await authService.logout(req.userId, token);

    res.json({
      success: true,
      message: 'Logout successful'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
}

// Refresh token
async function refreshToken(req, res) {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token required'
      });
    }

    const newToken = await authService.refreshToken(refreshToken);

    res.json({
      success: true,
      token: newToken
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid or expired refresh token'
    });
  }
}

// Generate OTP (with rate limiting)
async function generateOTP(req, res) {
  try {
    await otpLimiter(req, res, async () => {
      const result = await authService.generateAndSendOTP(req.userId, 'LOGIN');

      res.json({
        success: true,
        message: 'OTP sent successfully'
      });
    });
  } catch (error) {
    console.error('OTP generation error:', error);
    const status = error.message.includes('Too many') ? 429 : 500;
    res.status(status).json({
      success: false,
      message: error.message || 'Failed to generate OTP'
    });
  }
}

// Verify OTP
async function verifyOTP(req, res) {
  try {
    const { otp, type = 'LOGIN' } = req.body;

    await authService.verifyOTP(req.userId, otp, type);

    res.json({
      success: true,
      message: 'OTP verified successfully'
    });
  } catch (error) {
    console.error('OTP verification error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Invalid OTP'
    });
  }
}

// Setup TOTP
async function setupTOTP(req, res) {
  try {
    const result = await authService.setupTOTP(req.userId);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('TOTP setup error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to setup TOTP'
    });
  }
}

// Enable TOTP
async function enableTOTP(req, res) {
  try {
    const { token } = req.body;

    await authService.enableTOTP(req.userId, token);

    res.json({
      success: true,
      message: 'TOTP enabled successfully'
    });
  } catch (error) {
    console.error('TOTP enable error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to enable TOTP'
    });
  }
}

// Disable MFA
async function disableMFA(req, res) {
  try {
    const { mfaType } = req.body;

    await authService.disableMFA(req.userId, mfaType);

    res.json({
      success: true,
      message: 'MFA disabled successfully'
    });
  } catch (error) {
    console.error('MFA disable error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disable MFA'
    });
  }
}

// Get MFA status
async function getMFAStatus(req, res) {
  try {
    const mfaRecords = await authService.getMFAStatus(req.userId);

    res.json({
      success: true,
      data: mfaRecords
    });
  } catch (error) {
    console.error('MFA status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get MFA status'
    });
  }
}

// Request password reset
async function requestPasswordReset(req, res) {
  try {
    const { email } = req.body;
    const result = await authService.requestPasswordReset(email);

    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process password reset'
    });
  }
}

// Reset password with token
async function resetPassword(req, res) {
  try {
    const { token, newPassword } = req.body;

    await authService.resetPassword(token, newPassword);

    res.json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to reset password'
    });
  }
}

// Get current user profile
async function getProfile(req, res) {
  try {
    const accounts = await authService.getUserAccount(req.userId);

    res.json({
      success: true,
      data: {
        user: req.user,
        accounts
      }
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get profile'
    });
  }
}

module.exports = {
  register,
  login,
  logout,
  refreshToken,
  generateOTP,
  verifyOTP,
  setupTOTP,
  enableTOTP,
  disableMFA,
  getMFAStatus,
  requestPasswordReset,
  resetPassword,
  getProfile
};
