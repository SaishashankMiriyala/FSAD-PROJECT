# Secure Online Banking System with Multi-Factor Authentication

A full-stack secure banking application built with React, Node.js, Express, and MySQL. This project implements multi-factor authentication (MFA) to enhance security for online banking operations.

## Team Details

- **Project Title**: Secure Online Banking System with Multi-Factor Authentication
- **Course**: Full Stack Application Development (24SDCS02)
- **Semester**: 2025-26, Even Semester

## Features

### Authentication & Security
- User Registration with validation
- Secure Login with JWT tokens
- Multi-Factor Authentication (MFA)
  - Email OTP
  - TOTP (Google Authenticator, Authy)
- Password reset functionality
- Session management
- Account lockout after failed attempts
- Rate limiting for API endpoints

### Banking Operations
- View account balances
- Fund transfers (internal and external)
- Transaction history
- Beneficiary management
- Account statistics

### Admin Panel
- User management (activate/deactivate/lock)
- System statistics dashboard
- Transaction monitoring
- Security audit logs
- Suspicious activity detection

## Technology Stack

### Frontend
- React 18
- React Router v6
- Axios for API calls
- React Toastify for notifications
- QRCode.react for TOTP setup
- CSS3 with custom variables

### Backend
- Node.js
- Express.js
- MySQL2 (database)
- JWT (authentication)
- bcryptjs (password hashing)
- Speakeasy (TOTP)
- Nodemailer (email OTP)
- Helmet (security headers)
- Express Validator
- Rate limiting

### Database
- MySQL
- Tables: users, accounts, user_mfa, otp_codes, transactions, transaction_history, audit_logs, beneficiaries, user_sessions, password_resets

## Project Structure

```
secure-banking-system/
├── backend/
│   ├── src/
│   │   ├── config/         # Database, JWT, Email config
│   │   ├── controllers/    # Request handlers
│   │   ├── services/       # Business logic
│   │   ├── middleware/     # Auth, validation, rate limiting
│   │   ├── routes/         # API routes
│   │   └── server.js       # Entry point
│   ├── package.json
│   └── .env
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── services/       # API services
│   │   ├── context/        # Auth context
│   │   └── styles/         # CSS files
│   ├── package.json
│   └── .env
└── database/
    └── schema.sql          # Database schema
```

## Setup Instructions

### Prerequisites
- Node.js 18+ installed
- MySQL 8+ installed and running
- Git (optional)

### 1. Database Setup

1. Start your MySQL server
2. Run the schema file:
```bash
mysql -u root -p < database/schema.sql
```

Or manually execute the SQL in `database/schema.sql` in MySQL Workbench or similar tool.

### 2. Backend Setup

```bash
cd backend
npm install
```

Configure `.env` file with your settings:
- Database credentials
- JWT secret
- Email credentials (for OTP)

Start the backend:
```bash
npm run dev    # Development mode
npm start      # Production mode
```

Backend will run on `http://localhost:5000`

### 3. Frontend Setup

```bash
cd frontend
npm install
```

Configure `.env` file:
```
REACT_APP_API_URL=http://localhost:5000/api
```

Start the frontend:
```bash
npm start
```

Frontend will run on `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `POST /api/auth/refresh-token` - Refresh access token
- `POST /api/auth/generate-otp` - Generate OTP
- `POST /api/auth/verify-otp` - Verify OTP
- `POST /api/auth/mfa/setup-totp` - Setup TOTP
- `POST /api/auth/mfa/enable-totp` - Enable TOTP
- `GET /api/auth/profile` - Get user profile

### Banking
- `GET /api/banking/accounts` - Get user accounts
- `GET /api/banking/accounts/:id/balance` - Get account balance
- `GET /api/banking/transactions` - Get transaction history
- `POST /api/banking/transfer` - Transfer funds
- `GET /api/banking/verify-account/:number` - Verify account
- `POST /api/banking/beneficiaries` - Add beneficiary
- `GET /api/banking/beneficiaries` - Get beneficiaries
- `DELETE /api/banking/beneficiaries/:id` - Delete beneficiary

### Admin
- `GET /api/admin/users` - Get all users
- `GET /api/admin/users/:id` - Get user details
- `PUT /api/admin/users/:id/status` - Toggle user status
- `PUT /api/admin/users/:id/lock` - Toggle user lock
- `GET /api/admin/stats` - Get system statistics
- `GET /api/admin/transactions` - Get recent transactions
- `GET /api/admin/audit-logs` - Get audit logs
- `GET /api/admin/suspicious-activities` - Get suspicious activities

## Default Credentials

### Admin Account
- Email: `admin@securebank.com`
- Password: You need to create this with proper bcrypt hash

### Test User
Register a new account through the registration page.

## Security Features

1. **Password Hashing**: bcrypt with configurable salt rounds
2. **JWT Authentication**: Short-lived access tokens, refresh tokens
3. **Rate Limiting**: Login, OTP, and transaction rate limiters
4. **Account Lockout**: After 5 failed attempts
5. **Input Validation**: Express-validator for all inputs
6. **SQL Injection Prevention**: Parameterized queries
7. **XSS Prevention**: Helmet security headers
8. **CORS**: Configured for specific origins
9. **Audit Logging**: All sensitive actions logged

## Module Mapping (Team)

| Module | Roll Number |
|--------|-------------|
| User Registration & Authentication | 2420030210 |
| Multi-Factor Authentication (OTP/Auth App) | 2420030358 |
| Banking Operations (Balance, Transfer) | 2420030216 |
| Admin & Security Management | 2420030210 |

## Troubleshooting

### Database Connection Failed
- Verify MySQL is running
- Check database credentials in `.env`
- Ensure database `secure_banking_db` exists

### Email OTP Not Working
- Configure Gmail app password in `.env`
- Enable "Less secure app access" or use App Password

### Port Already in Use
- Change `PORT` in backend `.env`
- Update `REACT_APP_API_URL` in frontend `.env`

## License

This project is for educational purposes only.

## Contributors

Team members as listed above.
