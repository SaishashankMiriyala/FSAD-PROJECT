import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { bankingAPI } from '../services/api';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';

function TransferPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifiedAccount, setVerifiedAccount] = useState(null);

  const [formData, setFormData] = useState({
    fromAccountNumber: location.state?.fromAccount || '',
    toAccountNumber: '',
    amount: '',
    description: ''
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadAccounts();
    loadBeneficiaries();
  }, []);

  const loadAccounts = async () => {
    try {
      const response = await bankingAPI.getAccounts();
      setAccounts(response.data.data);
      if (!formData.fromAccountNumber && response.data.data.length > 0) {
        setFormData(prev => ({
          ...prev,
          fromAccountNumber: response.data.data[0].account_number
        }));
      }
    } catch (error) {
      toast.error('Failed to load accounts');
    }
  };

  const loadBeneficiaries = async () => {
    try {
      const response = await bankingAPI.getBeneficiaries();
      setBeneficiaries(response.data.data);
    } catch (error) {
      console.error('Failed to load beneficiaries');
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
    if (name === 'toAccountNumber') {
      setVerifiedAccount(null);
    }
  };

  const verifyAccount = async () => {
    if (!formData.toAccountNumber) {
      setErrors({ toAccountNumber: 'Please enter account number' });
      return;
    }

    setVerifying(true);
    setErrors({});

    try {
      const response = await bankingAPI.verifyAccount(formData.toAccountNumber);
      setVerifiedAccount(response.data.data);
      toast.success('Account verified successfully');
    } catch (error) {
      setErrors({ toAccountNumber: error.response?.data?.message || 'Account not found' });
      setVerifiedAccount(null);
      toast.error('Account not found');
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!verifiedAccount) {
      toast.warning('Please verify the recipient account first');
      return;
    }

    if (!formData.fromAccountNumber) {
      setErrors({ fromAccountNumber: 'Please select source account' });
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      await bankingAPI.transferFunds({
        fromAccountNumber: formData.fromAccountNumber,
        toAccountNumber: formData.toAccountNumber,
        amount: parseFloat(formData.amount),
        description: formData.description || 'Fund transfer'
      });

      toast.success('Transfer completed successfully!');
      setFormData({
        fromAccountNumber: formData.fromAccountNumber,
        toAccountNumber: '',
        amount: '',
        description: ''
      });
      setVerifiedAccount(null);
      loadAccounts();
    } catch (error) {
      const message = error.response?.data?.message || 'Transfer failed';
      setErrors({ general: message });
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddBeneficiary = () => {
    navigate('/beneficiaries');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-page">
      <Navbar user={user} onLogout={handleLogout} />

      <div className="container">
        <div className="page-header">
          <h1 className="page-title">Transfer Money</h1>
          <p className="page-subtitle">Send money to another account</p>
        </div>

        {errors.general && <div className="alert alert-danger">{errors.general}</div>}

        <div className="transfer-container">
          <div className="card">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">From Account</label>
                <select
                  name="fromAccountNumber"
                  className={`form-input ${errors.fromAccountNumber ? 'error' : ''}`}
                  value={formData.fromAccountNumber}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Account</option>
                  {accounts.map(acc => (
                    <option key={acc.account_id} value={acc.account_number}>
                      {acc.account_type} - {acc.account_number} (₹{parseFloat(acc.balance).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
                {errors.fromAccountNumber && <span className="form-error">{errors.fromAccountNumber}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">To Account Number</label>
                <div className="input-group">
                  <input
                    type="text"
                    name="toAccountNumber"
                    className={`form-input ${errors.toAccountNumber ? 'error' : ''}`}
                    placeholder="Enter account number"
                    value={formData.toAccountNumber}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={verifyAccount}
                    disabled={verifying || !formData.toAccountNumber}
                  >
                    {verifying ? 'Verifying...' : 'Verify'}
                  </button>
                </div>
                {errors.toAccountNumber && <span className="form-error">{errors.toAccountNumber}</span>}
              </div>

              {verifiedAccount && (
                <div className="alert alert-success">
                  <strong>✓ Verified:</strong> {verifiedAccount.accountHolder} - {verifiedAccount.accountType} Account
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Amount (₹)</label>
                <input
                  type="number"
                  name="amount"
                  className={`form-input ${errors.amount ? 'error' : ''}`}
                  placeholder="Enter amount"
                  value={formData.amount}
                  onChange={handleChange}
                  min="1"
                  step="0.01"
                  required
                />
                {errors.amount && <span className="form-error">{errors.amount}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">Description (Optional)</label>
                <input
                  type="text"
                  name="description"
                  className="form-input"
                  placeholder="Enter a note"
                  value={formData.description}
                  onChange={handleChange}
                  maxLength="500"
                />
              </div>

              <div className="form-group">
                <button type="submit" className="btn btn-primary btn-lg" disabled={loading || !verifiedAccount}>
                  {loading ? 'Processing...' : 'Transfer Money'}
                </button>
              </div>
            </form>
          </div>

          {/* Quick Beneficiaries */}
          <div className="card mt-3">
            <div className="card-header">
              <h3 className="card-title">Saved Beneficiaries</h3>
            </div>
            {beneficiaries.length === 0 ? (
              <p className="text-muted">No beneficiaries saved. <button className="btn-link" onClick={handleAddBeneficiary}>Add one</button></p>
            ) : (
              <div className="beneficiaries-list">
                {beneficiaries.map(ben => (
                  <button
                    key={ben.beneficiary_id}
                    className="beneficiary-chip"
                    onClick={() => setFormData(prev => ({ ...prev, toAccountNumber: ben.account_number }))}
                  >
                    {ben.beneficiary_name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TransferPage;
