const { pool } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class BankingService {
  // Get user accounts
  async getAccounts(userId) {
    const [accounts] = await pool.execute(
      `SELECT a.*, u.first_name, u.last_name
       FROM accounts a
       JOIN users u ON a.user_id = u.user_id
       WHERE a.user_id = ? AND a.is_active = TRUE
       ORDER BY a.created_at DESC`,
      [userId]
    );

    return accounts;
  }

  // Get account by account number
  async getAccountByNumber(accountNumber) {
    const [accounts] = await pool.execute(
      `SELECT a.*, u.first_name, u.last_name, u.email
       FROM accounts a
       JOIN users u ON a.user_id = u.user_id
       WHERE a.account_number = ? AND a.is_active = TRUE`,
      [accountNumber]
    );

    return accounts.length > 0 ? accounts[0] : null;
  }

  // Get account balance
  async getBalance(userId, accountId = null) {
    if (accountId) {
      const [accounts] = await pool.execute(
        'SELECT balance, account_number, account_type FROM accounts WHERE account_id = ? AND user_id = ?',
        [accountId, userId]
      );
      return accounts[0] || null;
    }

    // Get primary account (first account)
    const [accounts] = await pool.execute(
      'SELECT balance, account_number, account_type, account_id FROM accounts WHERE user_id = ? AND is_active = TRUE LIMIT 1',
      [userId]
    );

    return accounts[0] || null;
  }

  // Get transaction history
  async getTransactionHistory(userId, accountId = null, limit = 50, offset = 0) {
    let query = `
      SELECT th.*
      FROM transaction_history th
      WHERE th.user_id = ?
    `;
    const params = [userId];

    if (accountId) {
      query += ` AND EXISTS (
        SELECT 1 FROM transactions t
        WHERE t.transaction_id = th.transaction_id
        AND (t.from_account_id = ? OR t.to_account_id = ?)
      )`;
      params.push(accountId, accountId);
    }

    query += ` ORDER BY th.created_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const [transactions] = await pool.execute(query, params);

    return transactions;
  }

  // Fund transfer
  async transferFunds(userId, fromAccountNumber, toAccountNumber, amount, description) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      // Get source account
      const [fromAccounts] = await connection.execute(
        `SELECT a.*, u.first_name, u.last_name FROM accounts a
         JOIN users u ON a.user_id = u.user_id
         WHERE a.account_number = ? AND a.user_id = ? AND a.is_active = TRUE
         FOR UPDATE`,
        [fromAccountNumber, userId]
      );

      if (!fromAccounts.length) {
        throw new Error('Source account not found');
      }

      const fromAccount = fromAccounts[0];

      // Check sufficient balance
      if (fromAccount.balance < amount) {
        throw new Error('Insufficient balance');
      }

      // Get destination account
      const [toAccounts] = await connection.execute(
        `SELECT a.*, u.first_name, u.last_name FROM accounts a
         JOIN users u ON a.user_id = u.user_id
         WHERE a.account_number = ? AND a.is_active = TRUE
         FOR UPDATE`,
        [toAccountNumber]
      );

      if (!toAccounts.length) {
        throw new Error('Destination account not found');
      }

      const toAccount = toAccounts[0];

      // Prevent self-transfer
      if (fromAccount.user_id === toAccount.user_id) {
        throw new Error('Cannot transfer to own account. Use internal transfer instead.');
      }

      const referenceNumber = this.generateReferenceNumber();
      const amountNum = parseFloat(amount);

      // Debit from source account
      const newFromBalance = fromAccount.balance - amountNum;
      await connection.execute(
        'UPDATE accounts SET balance = ? WHERE account_id = ?',
        [newFromBalance, fromAccount.account_id]
      );

      // Credit to destination account
      await connection.execute(
        'UPDATE accounts SET balance = balance + ? WHERE account_id = ?',
        [amountNum, toAccount.account_id]
      );

      // Create debit transaction
      const [debitResult] = await connection.execute(
        `INSERT INTO transactions
         (transaction_type, from_account_id, to_account_id, amount, balance_after, description, reference_number, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ['TRANSFER_OUT', fromAccount.account_id, toAccount.account_id, amountNum, newFromBalance, description || 'Fund transfer', referenceNumber, 'COMPLETED']
      );

      // Create credit transaction
      const [creditResult] = await connection.execute(
        `INSERT INTO transactions
         (transaction_type, from_account_id, to_account_id, amount, balance_after, description, reference_number, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ['TRANSFER_IN', fromAccount.account_id, toAccount.account_id, amountNum, toAccount.balance + amountNum, `Received from ${fromAccount.first_name} ${fromAccount.last_name}`, referenceNumber, 'COMPLETED']
      );

      // Add to transaction history for sender
      await connection.execute(
        `INSERT INTO transaction_history
         (transaction_id, user_id, transaction_type, amount, balance_after, description, counterparty_account, counterparty_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [debitResult.insertId, userId, 'DEBIT', amountNum, newFromBalance, description || 'Fund transfer', toAccountNumber, `${toAccount.first_name} ${toAccount.last_name}`]
      );

      // Add to transaction history for receiver
      await connection.execute(
        `INSERT INTO transaction_history
         (transaction_id, user_id, transaction_type, amount, balance_after, description, counterparty_account, counterparty_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [creditResult.insertId, toAccount.user_id, 'CREDIT', amountNum, toAccount.balance + amountNum, `Received from ${fromAccount.first_name} ${fromAccount.last_name}`, fromAccountNumber, `${fromAccount.first_name} ${fromAccount.last_name}`]
      );

      // Log audit
      await connection.execute(
        `INSERT INTO audit_logs (user_id, action, action_type, status, details)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, 'TRANSFER', 'TRANSFER_OUT', 'SUCCESS', `Transferred ${amountNum} to ${toAccountNumber}`]
      );

      await connection.commit();

      return {
        success: true,
        message: 'Transfer completed successfully',
        referenceNumber,
        newBalance: newFromBalance,
        transactionId: debitResult.insertId
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Internal transfer (between own accounts)
  async internalTransfer(userId, fromAccountNumber, toAccountNumber, amount, description) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      // Get both accounts
      const [accounts] = await connection.execute(
        `SELECT a.* FROM accounts a
         WHERE a.user_id = ? AND a.is_active = TRUE
         AND a.account_number IN (?, ?)
         FOR UPDATE`,
        [userId, fromAccountNumber, toAccountNumber]
      );

      if (accounts.length !== 2) {
        throw new Error('One or both accounts not found');
      }

      const fromAccount = accounts.find(a => a.account_number === fromAccountNumber);
      const toAccount = accounts.find(a => a.account_number === toAccountNumber);

      if (!fromAccount || !toAccount) {
        throw new Error('Invalid accounts');
      }

      // Check sufficient balance
      if (fromAccount.balance < amount) {
        throw new Error('Insufficient balance');
      }

      const referenceNumber = this.generateReferenceNumber();
      const amountNum = parseFloat(amount);

      // Debit from source
      const newFromBalance = fromAccount.balance - amountNum;
      await connection.execute(
        'UPDATE accounts SET balance = ? WHERE account_id = ?',
        [newFromBalance, fromAccount.account_id]
      );

      // Credit to destination
      const newToBalance = toAccount.balance + amountNum;
      await connection.execute(
        'UPDATE accounts SET balance = ? WHERE account_id = ?',
        [newToBalance, toAccount.account_id]
      );

      // Create transactions
      const [debitResult] = await connection.execute(
        `INSERT INTO transactions
         (transaction_type, from_account_id, to_account_id, amount, balance_after, description, reference_number, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ['TRANSFER_OUT', fromAccount.account_id, toAccount.account_id, amountNum, newFromBalance, description || 'Internal transfer', referenceNumber, 'COMPLETED']
      );

      await connection.execute(
        `INSERT INTO transactions
         (transaction_type, from_account_id, to_account_id, amount, balance_after, description, reference_number, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ['TRANSFER_IN', fromAccount.account_id, toAccount.account_id, amountNum, newToBalance, 'Internal transfer', referenceNumber, 'COMPLETED']
      );

      // Transaction history
      await connection.execute(
        `INSERT INTO transaction_history
         (transaction_id, user_id, transaction_type, amount, balance_after, description, counterparty_account)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [debitResult.insertId, userId, 'DEBIT', amountNum, newFromBalance, description || 'Internal transfer', toAccountNumber]
      );

      await connection.execute(
        `INSERT INTO transaction_history
         (transaction_id, user_id, transaction_type, amount, balance_after, description, counterparty_account)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [debitResult.insertId, userId, 'CREDIT', amountNum, newToBalance, 'Internal transfer', fromAccountNumber]
      );

      await connection.commit();

      return {
        success: true,
        message: 'Internal transfer completed',
        referenceNumber,
        newBalance: newFromBalance
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Add beneficiary
  async addBeneficiary(userId, beneficiaryData) {
    const { accountNumber, beneficiaryName, bankName, ifscCode } = beneficiaryData;

    // Check if beneficiary already exists
    const [existing] = await pool.execute(
      'SELECT beneficiary_id FROM beneficiaries WHERE user_id = ? AND account_number = ?',
      [userId, accountNumber]
    );

    if (existing.length > 0) {
      throw new Error('Beneficiary already exists');
    }

    const [result] = await pool.execute(
      `INSERT INTO beneficiaries (user_id, account_number, beneficiary_name, bank_name, ifsc_code)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, accountNumber, beneficiaryName, bankName || null, ifscCode || null]
    );

    return {
      success: true,
      message: 'Beneficiary added successfully',
      beneficiaryId: result.insertId
    };
  }

  // Get beneficiaries
  async getBeneficiaries(userId) {
    const [beneficiaries] = await pool.execute(
      'SELECT * FROM beneficiaries WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    return beneficiaries;
  }

  // Delete beneficiary
  async deleteBeneficiary(userId, beneficiaryId) {
    const [result] = await pool.execute(
      'DELETE FROM beneficiaries WHERE beneficiary_id = ? AND user_id = ?',
      [beneficiaryId, userId]
    );

    if (result.affectedRows === 0) {
      throw new Error('Beneficiary not found');
    }

    return { success: true, message: 'Beneficiary removed' };
  }

  // Get account statistics
  async getAccountStats(userId) {
    const [stats] = await pool.execute(
      `SELECT
        COUNT(DISTINCT a.account_id) as total_accounts,
        SUM(a.balance) as total_balance,
        (SELECT COUNT(*) FROM transactions t
         JOIN accounts acc ON t.from_account_id = acc.account_id OR t.to_account_id = acc.account_id
         WHERE acc.user_id = ? AND DATE(t.created_at) = CURDATE()) as today_transactions,
        (SELECT COALESCE(SUM(t.amount), 0) FROM transactions t
         JOIN accounts acc ON t.from_account_id = acc.account_id
         WHERE acc.user_id = ? AND t.transaction_type = 'TRANSFER_OUT'
         AND DATE(t.created_at) = CURDATE()) as today_debits,
        (SELECT COALESCE(SUM(t.amount), 0) FROM transactions t
         JOIN accounts acc ON t.to_account_id = acc.account_id
         WHERE acc.user_id = ? AND t.transaction_type = 'TRANSFER_IN'
         AND DATE(t.created_at) = CURDATE()) as today_credits
       FROM accounts a
       WHERE a.user_id = ? AND a.is_active = TRUE`,
      [userId, userId, userId, userId]
    );

    return stats[0];
  }

  // Generate reference number
  generateReferenceNumber() {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `TXN${timestamp}${random}`;
  }

  // Verify account before transfer
  async verifyAccount(accountNumber) {
    const account = await this.getAccountByNumber(accountNumber);

    if (!account) {
      throw new Error('Account not found');
    }

    return {
      accountNumber: account.account_number,
      accountHolder: `${account.first_name} ${account.last_name}`,
      bankName: 'Secure Bank',
      accountType: account.account_type
    };
  }
}

module.exports = new BankingService();
