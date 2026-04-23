import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { bankingAPI } from '../services/api';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';

function AccountsPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAccounts();
  }, []);

  const loadAccounts = async () => {
    try {
      const response = await bankingAPI.getAccounts();
      setAccounts(response.data.data);
    } catch (error) {
      toast.error('Failed to load accounts');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="dashboard-page">
        <Navbar user={user} onLogout={handleLogout} />
        <div className="container">
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading accounts...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <Navbar user={user} onLogout={handleLogout} />

      <div className="container">
        <div className="page-header">
          <h1 className="page-title">My Accounts</h1>
          <p className="page-subtitle">View and manage your bank accounts</p>
        </div>

        <div className="accounts-grid-large">
          {accounts.map((account) => (
            <div key={account.account_id} className="account-card-large">
              <div className="account-card-header">
                <div>
                  <span className="account-type-large">{account.account_type}</span>
                  <span className={`badge ${account.is_active ? 'badge-success' : 'badge-danger'}`}>
                    {account.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <span className="account-icon">🏦</span>
              </div>

              <div className="account-card-number">
                <span>Account Number</span>
                <strong>{account.account_number}</strong>
              </div>

              <div className="account-card-balance">
                <span>Available Balance</span>
                <strong>₹{parseFloat(account.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
              </div>

              <div className="account-card-info">
                <div className="info-item">
                  <span>Opened</span>
                  <strong>{new Date(account.created_at).toLocaleDateString('en-IN')}</strong>
                </div>
              </div>

              <div className="account-card-actions">
                <button
                  className="btn btn-primary"
                  onClick={() => navigate('/transfer', { state: { fromAccount: account.account_number } })}
                >
                  Transfer
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => navigate('/transactions', { state: { accountId: account.account_id } })}
                >
                  View History
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default AccountsPage;
