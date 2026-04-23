const { verifyToken } = require('../config/jwt');
const { pool } = require('../config/database');

async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }

    // Verify user exists and is active
    const [users] = await pool.execute(
      'SELECT user_id, email, first_name, last_name, is_active, is_locked FROM users WHERE user_id = ?',
      [decoded.userId]
    );

    if (!users.length || !users[0].is_active) {
      return res.status(401).json({
        success: false,
        message: 'User not found or inactive'
      });
    }

    if (users[0].is_locked) {
      return res.status(403).json({
        success: false,
        message: 'Account is locked. Please contact support.'
      });
    }

    req.user = users[0];
    req.userId = decoded.userId;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Authentication failed'
    });
  }
}

async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = verifyToken(token);

      if (decoded) {
        const [users] = await pool.execute(
          'SELECT user_id, email, first_name, last_name FROM users WHERE user_id = ?',
          [decoded.userId]
        );

        if (users.length && users[0].is_active) {
          req.user = users[0];
          req.userId = decoded.userId;
        }
      }
    }
    next();
  } catch (error) {
    next();
  }
}

function adminMiddleware(req, res, next) {
  if (req.user.email !== 'admin@securebank.com') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required'
    });
  }
  next();
}

module.exports = { authMiddleware, optionalAuth, adminMiddleware };
