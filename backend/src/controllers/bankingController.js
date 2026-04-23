const bankingService = require('../services/bankingService');
const { transactionLimiter } = require('../middleware/rateLimiter');

// Get user accounts
async function getAccounts(req, res) {
  try {
    const accounts = await bankingService.getAccounts(req.userId);

    res.json({
      success: true,
      data: accounts
    });
  } catch (error) {
    console.error('Get accounts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get accounts'
    });
  }
}

// Get account balance
async function getBalance(req, res) {
  try {
    const { accountId } = req.params;
    const balance = await bankingService.getBalance(req.userId, accountId);

    if (!balance) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    res.json({
      success: true,
      data: balance
    });
  } catch (error) {
    console.error('Get balance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get balance'
    });
  }
}

// Get transaction history
async function getTransactionHistory(req, res) {
  try {
    const { accountId, limit = 50, offset = 0 } = req.query;
    const transactions = await bankingService.getTransactionHistory(
      req.userId,
      accountId,
      parseInt(limit),
      parseInt(offset)
    );

    res.json({
      success: true,
      data: transactions
    });
  } catch (error) {
    console.error('Get transaction history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transaction history'
    });
  }
}

// Fund transfer (with rate limiting)
async function transferFunds(req, res) {
  try {
    await transactionLimiter(req, res, async () => {
      const { toAccountNumber, amount, description, fromAccountNumber } = req.body;

      // Determine if internal or external transfer
      const [fromAccounts] = require('../config/database').pool.execute(
        'SELECT user_id FROM accounts WHERE account_number = ?',
        [fromAccountNumber || req.body.fromAccountNumber]
      );

      let result;
      if (fromAccounts[0]?.user_id === req.userId) {
        // Internal transfer
        result = await bankingService.internalTransfer(
          req.userId,
          fromAccountNumber,
          toAccountNumber,
          amount,
          description
        );
      } else {
        // External transfer
        result = await bankingService.transferFunds(
          req.userId,
          fromAccountNumber,
          toAccountNumber,
          amount,
          description
        );
      }

      res.json({
        success: true,
        message: result.message,
        data: {
          referenceNumber: result.referenceNumber,
          newBalance: result.newBalance,
          transactionId: result.transactionId
        }
      });
    });
  } catch (error) {
    console.error('Transfer error:', error);
    const status = error.message.includes('Insufficient') ? 400 : 500;
    res.status(status).json({
      success: false,
      message: error.message || 'Transfer failed'
    });
  }
}

// Verify account
async function verifyAccount(req, res) {
  try {
    const { accountNumber } = req.params;
    const result = await bankingService.verifyAccount(accountNumber);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Verify account error:', error);
    res.status(404).json({
      success: false,
      message: error.message || 'Account not found'
    });
  }
}

// Add beneficiary
async function addBeneficiary(req, res) {
  try {
    const result = await bankingService.addBeneficiary(req.userId, req.body);

    res.status(201).json({
      success: true,
      message: result.message,
      data: { beneficiaryId: result.beneficiaryId }
    });
  } catch (error) {
    console.error('Add beneficiary error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to add beneficiary'
    });
  }
}

// Get beneficiaries
async function getBeneficiaries(req, res) {
  try {
    const beneficiaries = await bankingService.getBeneficiaries(req.userId);

    res.json({
      success: true,
      data: beneficiaries
    });
  } catch (error) {
    console.error('Get beneficiaries error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get beneficiaries'
    });
  }
}

// Delete beneficiary
async function deleteBeneficiary(req, res) {
  try {
    const { beneficiaryId } = req.params;
    await bankingService.deleteBeneficiary(req.userId, beneficiaryId);

    res.json({
      success: true,
      message: 'Beneficiary deleted successfully'
    });
  } catch (error) {
    console.error('Delete beneficiary error:', error);
    res.status(404).json({
      success: false,
      message: error.message || 'Failed to delete beneficiary'
    });
  }
}

// Get account statistics
async function getAccountStats(req, res) {
  try {
    const stats = await bankingService.getAccountStats(req.userId);

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get statistics'
    });
  }
}

module.exports = {
  getAccounts,
  getBalance,
  getTransactionHistory,
  transferFunds,
  verifyAccount,
  addBeneficiary,
  getBeneficiaries,
  deleteBeneficiary,
  getAccountStats
};
