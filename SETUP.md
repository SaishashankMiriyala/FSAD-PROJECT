# Quick Setup Guide

## Step 1: Install MySQL

Download and install MySQL from https://dev.mysql.com/downloads/mysql/

During installation:
- Set root password (remember this!)
- Keep default port (3306)

## Step 2: Create Database

Open MySQL Command Line Client or MySQL Workbench and run:

```sql
-- Create database
CREATE DATABASE IF NOT EXISTS secure_banking_db;

-- Use the database
USE secure_banking_db;

-- Run the schema (copy contents from database/schema.sql)
```

Or use the command line:
```bash
mysql -u root -p < database/schema.sql
```

## Step 3: Configure Backend

Edit `backend/.env` file:
```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=secure_banking_db
```

For email OTP (optional), configure:
```
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
```

## Step 4: Install Dependencies

Already done! If you need to reinstall:
```bash
cd backend
npm install

cd ../frontend
npm install
```

## Step 5: Start the Application

### Option A: Two terminals

Terminal 1 (Backend):
```bash
cd backend
npm run dev
```
Backend runs on http://localhost:5000

Terminal 2 (Frontend):
```bash
cd frontend
npm start
```
Frontend runs on http://localhost:3000

### Option B: Using start script

```bash
# Windows (PowerShell)
.\start.bat

# Linux/Mac
./start.sh
```

## Step 6: Create Admin User

The admin user needs to be created with a proper password hash.

Run this SQL to create an admin with password `Admin@123`:

```sql
USE secure_banking_db;

-- Generate bcrypt hash for 'Admin@123'
-- You can use online bcrypt generator with salt rounds = 10
-- Or use Node.js:
-- const bcrypt = require('bcryptjs');
-- console.log(bcrypt.hashSync('Admin@123', 10));

INSERT INTO users (email, password_hash, first_name, last_name, phone, is_active)
VALUES ('admin@securebank.com', '$2a$10$[YOUR_BCRYPT_HASH]', 'Admin', 'User', '1234567890', TRUE);
```

For testing, you can register a regular user through the UI at http://localhost:3000/register

## Testing the Application

1. Open http://localhost:3000
2. Click "Create Account" to register a new user
3. Use a valid email format (test@example.com)
4. Password must have: 8+ chars, uppercase, lowercase, number, special char
5. After registration, login with your credentials
6. Try fund transfers, viewing transactions, etc.

## Troubleshooting

### "Database connection failed"
- Check MySQL is running: `mysql --version`
- Verify credentials in `backend/.env`
- Ensure database exists: `SHOW DATABASES;` in MySQL

### "Port 5000 already in use"
- Change PORT in `backend/.env`
- Update `REACT_APP_API_URL` in `frontend/.env`

### "Port 3000 already in use"
```bash
# Windows
set PORT=3001 && npm start

# Linux/Mac
PORT=3001 npm start
```

### Email OTP not working
- Use Gmail App Password, not regular password
- Enable 2FA on Gmail first
- Or skip email OTP and use TOTP (Google Authenticator)

## Features to Test

1. **Registration**: Create new account with validation
2. **Login**: JWT-based authentication
3. **MFA Setup**: Enable TOTP in profile settings
4. **Fund Transfer**: Transfer between accounts
5. **Transaction History**: View all transactions
6. **Beneficiaries**: Add/manage frequent recipients
7. **Admin Panel**: Access at http://localhost:3000/admin (requires admin email)

## API Testing with Postman

Import the collection or test endpoints:

```bash
# Health check
curl http://localhost:5000/api/health

# Register
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test@1234","firstName":"Test","lastName":"User"}'

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test@1234"}'
```
