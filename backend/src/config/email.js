const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: process.env.EMAIL_PORT || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});

async function sendEmail(options) {
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'Secure Bank <noreply@securebank.com>',
    to: options.to,
    subject: options.subject,
    html: options.html
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Email send failed:', error.message);
    return { success: false, error: error.message };
  }
}

async function sendOTPEmail(email, otp, type = 'login') {
  const subjectMap = {
    login: 'Your Login OTP - Secure Bank',
    transaction: 'Transaction Verification OTP - Secure Bank',
    password_reset: 'Password Reset OTP - Secure Bank'
  };

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #1e3c72, #2a5298); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .otp-box { background: white; border: 2px dashed #1e3c72; padding: 20px; text-align: center; margin: 20px 0; border-radius: 5px; }
        .otp-code { font-size: 32px; font-weight: bold; color: #1e3c72; letter-spacing: 5px; }
        .warning { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin-top: 20px; border-radius: 5px; }
        .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🔐 Secure Bank</h1>
          <p>Your Security is Our Priority</p>
        </div>
        <div class="content">
          <h2>${type === 'login' ? 'Login Verification' : type === 'transaction' ? 'Transaction Verification' : 'Password Reset'}</h2>
          <p>Hello,</p>
          <p>You have requested a One-Time Password (OTP) for ${type.replace('_', ' ')}. Please use the following OTP to complete your request:</p>

          <div class="otp-box">
            <div class="otp-code">${otp}</div>
            <p style="margin: 10px 0 0 0; color: #666; font-size: 14px;">Valid for 5 minutes</p>
          </div>

          <div class="warning">
            <strong>⚠️ Security Notice:</strong> Never share this OTP with anyone. Our team will never ask for your OTP. If you didn't request this, please ignore this email.
          </div>

          <div class="footer">
            <p>This is an automated message from Secure Bank.</p>
            <p>&copy; ${new Date().getFullYear()} Secure Bank. All rights reserved.</p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject: subjectMap[type] || subjectMap.login,
    html
  });
}

module.exports = { sendEmail, sendOTPEmail };
