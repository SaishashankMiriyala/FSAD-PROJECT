const express = require('express');
const router = express.Router();
const bankingController = require('../controllers/bankingController');
const { authMiddleware } = require('../middleware/auth');
const { transferValidation } = require('../middleware/validator');

// All routes require authentication
router.use(authMiddleware);

router.get('/accounts', bankingController.getAccounts);
router.get('/accounts/:accountId/balance', bankingController.getBalance);
router.get('/transactions', bankingController.getTransactionHistory);
router.post('/transfer', transferValidation, bankingController.transferFunds);
router.get('/verify-account/:accountNumber', bankingController.verifyAccount);
router.post('/beneficiaries', bankingController.addBeneficiary);
router.get('/beneficiaries', bankingController.getBeneficiaries);
router.delete('/beneficiaries/:beneficiaryId', bankingController.deleteBeneficiary);
router.get('/stats', bankingController.getAccountStats);

module.exports = router;
