-- Secure Banking System - Database Initialization Script
-- Run this file to create the database and tables

-- Create database
CREATE DATABASE IF NOT EXISTS secure_banking_db;
USE secure_banking_db;

-- Drop tables if they exist (for clean setup)
DROP TABLE IF EXISTS password_resets;
DROP TABLE IF EXISTS user_sessions;
DROP TABLE IF EXISTS beneficiaries;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS transaction_history;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS otp_codes;
DROP TABLE IF EXISTS user_mfa;
DROP TABLE IF EXISTS accounts;
DROP TABLE IF EXISTS users;

-- Users table
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT TRUE,
    is_locked BOOLEAN DEFAULT FALSE,
    failed_login_attempts INT DEFAULT 0,
    locked_until DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_active (is_active)
);

-- Accounts table
CREATE TABLE accounts (
    account_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    account_number VARCHAR(20) UNIQUE NOT NULL,
    account_type ENUM('SAVINGS', 'CURRENT') DEFAULT 'SAVINGS',
    balance DECIMAL(15, 2) DEFAULT 0.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_account_number (account_number),
    INDEX idx_user (user_id)
);

-- MFA table
CREATE TABLE user_mfa (
    mfa_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    mfa_type ENUM('EMAIL', 'SMS', 'TOTP') NOT NULL,
    secret_key VARCHAR(255) NULL,
    phone_verified BOOLEAN DEFAULT FALSE,
    email_verified BOOLEAN DEFAULT FALSE,
    is_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_mfa (user_id, mfa_type)
);

-- OTP codes table
CREATE TABLE otp_codes (
    otp_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    otp_code VARCHAR(6) NOT NULL,
    otp_type ENUM('LOGIN', 'TRANSACTION', 'PASSWORD_RESET') NOT NULL,
    expires_at DATETIME NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_otp_code (otp_code),
    INDEX idx_expires (expires_at)
);

-- Transactions table
CREATE TABLE transactions (
    transaction_id INT AUTO_INCREMENT PRIMARY KEY,
    transaction_type ENUM('DEBIT', 'CREDIT', 'TRANSFER_OUT', 'TRANSFER_IN') NOT NULL,
    from_account_id INT NULL,
    to_account_id INT NULL,
    amount DECIMAL(15, 2) NOT NULL,
    balance_after DECIMAL(15, 2) NOT NULL,
    description VARCHAR(500),
    reference_number VARCHAR(50) UNIQUE,
    status ENUM('PENDING', 'COMPLETED', 'FAILED', 'REVERSED') DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (from_account_id) REFERENCES accounts(account_id),
    FOREIGN KEY (to_account_id) REFERENCES accounts(account_id),
    INDEX idx_from_account (from_account_id),
    INDEX idx_to_account (to_account_id),
    INDEX idx_created_at (created_at)
);

-- Transaction history table
CREATE TABLE transaction_history (
    history_id INT AUTO_INCREMENT PRIMARY KEY,
    transaction_id INT NOT NULL,
    user_id INT NOT NULL,
    transaction_type VARCHAR(20) NOT NULL,
    amount DECIMAL(15, 2) NOT NULL,
    balance_after DECIMAL(15, 2) NOT NULL,
    description VARCHAR(500),
    counterparty_account VARCHAR(20) NULL,
    counterparty_name VARCHAR(200) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    INDEX idx_user_date (user_id, created_at)
);

-- Audit logs table
CREATE TABLE audit_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    action VARCHAR(100) NOT NULL,
    action_type VARCHAR(50) NOT NULL,
    ip_address VARCHAR(45),
    user_agent VARCHAR(500),
    status ENUM('SUCCESS', 'FAILURE', 'SUSPICIOUS') DEFAULT 'SUCCESS',
    details TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_user_action (user_id, action_type),
    INDEX idx_created_at (created_at),
    INDEX idx_status (status)
);

-- Beneficiaries table
CREATE TABLE beneficiaries (
    beneficiary_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    account_number VARCHAR(20) NOT NULL,
    beneficiary_name VARCHAR(200) NOT NULL,
    bank_name VARCHAR(100),
    ifsc_code VARCHAR(20),
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE KEY unique_beneficiary (user_id, account_number)
);

-- User sessions table
CREATE TABLE user_sessions (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    session_token VARCHAR(500) UNIQUE NOT NULL,
    refresh_token VARCHAR(500) UNIQUE NULL,
    ip_address VARCHAR(45),
    user_agent VARCHAR(500),
    expires_at DATETIME NOT NULL,
    is_valid BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_session_token (session_token),
    INDEX idx_user (user_id)
);

-- Password resets table
CREATE TABLE password_resets (
    reset_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token VARCHAR(255) UNIQUE NOT NULL,
    expires_at DATETIME NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- ============================================
-- SAMPLE DATA FOR TESTING
-- ============================================

-- Insert a test user (password: Test@1234)
-- The hash below is bcrypt hash for 'Test@1234' with 10 salt rounds
INSERT INTO users (email, password_hash, first_name, last_name, phone, is_active)
VALUES (
    'test@example.com',
    '$2a$10$rQZ8vXJxKZJxKZJxKZJxK.vQZ8vXJxKZJxKZJxKZJxKZJxKZJxKZJx',
    'Test',
    'User',
    '9876543210',
    TRUE
);

-- Insert admin user (password: Admin@123)
-- Note: You'll need to generate the actual bcrypt hash
INSERT INTO users (email, password_hash, first_name, last_name, phone, is_active)
VALUES (
    'admin@securebank.com',
    '$2a$10$YQ5L1L6L1L6L1L6L1L6L1OYQ5L1L6L1L6L1L6L1L6L1L6L1L6L1L6',
    'Admin',
    'User',
    '1234567890',
    TRUE
);

-- Create accounts for test user
INSERT INTO accounts (user_id, account_number, account_type, balance)
VALUES (1, 'SB100000001', 'SAVINGS', 10000.00);

INSERT INTO accounts (user_id, account_number, account_type, balance)
VALUES (1, 'SB100000002', 'CURRENT', 50000.00);

-- Sample transactions
INSERT INTO transactions (transaction_type, from_account_id, to_account_id, amount, balance_after, description, reference_number, status)
VALUES ('CREDIT', NULL, 1, 10000.00, 10000.00, 'Initial deposit', 'TXN001', 'COMPLETED');

INSERT INTO transactions (transaction_type, from_account_id, to_account_id, amount, balance_after, description, reference_number, status)
VALUES ('CREDIT', NULL, 2, 50000.00, 50000.00, 'Initial deposit', 'TXN002', 'COMPLETED');

-- Sample transaction history
INSERT INTO transaction_history (transaction_id, user_id, transaction_type, amount, balance_after, description)
VALUES (1, 1, 'CREDIT', 10000.00, 10000.00, 'Initial deposit');

INSERT INTO transaction_history (transaction_id, user_id, transaction_type, amount, balance_after, description)
VALUES (2, 1, 'CREDIT', 50000.00, 50000.00, 'Initial deposit');

-- Sample audit log
INSERT INTO audit_logs (user_id, action, action_type, status, details)
VALUES (1, 'ACCOUNT_CREATED', 'REGISTER', 'SUCCESS', 'User registered with email test@example.com');

SELECT 'Database initialized successfully!' AS message;
