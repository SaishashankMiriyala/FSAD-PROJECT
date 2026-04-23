const { body, param, query, validationResult } = require('express-validator');

// Validation error handler
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.path,
        message: err.msg
      }))
    });
  }
  next();
};

// Registration validation
const registerValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain uppercase, lowercase, number, and special character'),
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('phone')
    .optional()
    .matches(/^[0-9]{10}$/)
    .withMessage('Please provide a valid 10-digit phone number'),
  handleValidationErrors
];

// Login validation
const loginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors
];

// Fund transfer validation
const transferValidation = [
  body('toAccountNumber')
    .notEmpty()
    .withMessage('Recipient account number is required')
    .matches(/^[0-9]{9,18}$/)
    .withMessage('Invalid account number format'),
  body('amount')
    .isFloat({ min: 1 })
    .withMessage('Amount must be greater than 0')
    .toFloat()
    .custom(value => {
      if (value > 1000000) {
        throw new Error('Amount exceeds maximum transfer limit');
      }
      return true;
    }),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  handleValidationErrors
];

// OTP verification validation
const otpValidation = [
  body('otp')
    .isLength({ min: 6, max: 6 })
    .matches(/^[0-9]{6}$/)
    .withMessage('OTP must be 6 digits'),
  body('type')
    .optional()
    .isIn(['LOGIN', 'TRANSACTION', 'PASSWORD_RESET'])
    .withMessage('Invalid OTP type'),
  handleValidationErrors
];

// Account number validation
const accountValidation = [
  param('accountNumber')
    .matches(/^[0-9]{9,18}$/)
    .withMessage('Invalid account number format'),
  handleValidationErrors
];

// Amount validation
const amountValidation = [
  body('amount')
    .isFloat({ min: 0.01 })
    .withMessage('Amount must be greater than 0'),
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  registerValidation,
  loginValidation,
  transferValidation,
  otpValidation,
  accountValidation,
  amountValidation
};
