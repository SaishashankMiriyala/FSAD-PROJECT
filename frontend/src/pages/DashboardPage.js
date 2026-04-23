import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { bankingAPI } from '../services/api';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';

function DashboardPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [accountsRes, statsRes, transactionsRes] = await Promise.all([
        bankingAPI.getAccounts(),
        bankingAPI.getAccountStats(),
        bankingAPI.getTransactionHistory({ limit: 10 })
      ]);

      setAccounts(accountsRes.data.data);
      setStats(statsRes.data.data);
      setTransactions(transactionsRes.data.data);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
    toast.success('Logged out successfully');
  };

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <Navbar user={user} onLogout={handleLogout} />

      <div className="container">
        <div className="page-header">
          <h1 className="page-title">Welcome back, {user?.firstName}!</h1>
          <p className="page-subtitle">Manage your accounts and transactions</p>
        </div>

        {/* Stats Cards */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">💰</div>
            <div className="stat-info">
              <span className="stat-label">Total Balance</span>
              <span className="stat-value">₹{stats?.total_balance?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}</span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">🏦</div>
            <div className="stat-info">
              <span className="stat-label">Accounts</span>
              <span className="stat-value">{stats?.total_accounts || 0}</span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">📊</div>
            <div className="stat-info">
              <span className="stat-label">Today's Transactions</span>
              <span className="stat-value">{stats?.today_transactions || 0}</span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">📥</div>
            <div className="stat-info">
              <span className="stat-label">Today's Credits</span>
              <span className="stat-value">₹{stats?.today_credits?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}</span>
            </div>
          </div>
        </div>

        {/* Accounts Section */}
        <div className="dashboard-section">
          <div className="section-header">
            <h2>Your Accounts</h2>
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/accounts')}>
              View All
            </button>
          </div>

          <div className="accounts-grid">
            {accounts.map((account) => (
              <div key={account.account_id} className="account-card">
                <div className="account-header">
                  <span className="account-type">{account.account_type}</span>
                  <span className={`badge ${account.is_active ? 'badge-success' : 'badge-danger'}`}>
                    {account.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="account-number">
                  **** {account.account_number.slice(-4)}
                </div>
                <div className="account-balance">
                  ₹{parseFloat(account.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="account-actions">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate('/transfer', { state: { fromAccount: account.account_number } })}
                  >
                    Transfer
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate('/transactions', { state: { accountId: account.account_id } })}
                  >
                    History
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="dashboard-section">
          <div className="section-header">
            <h2>Recent Transactions</h2>
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/transactions')}>
              View All
            </button>
          </div>

          <div className="transactions-table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="text-center">No transactions found</td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.history_id}>
                      <td>{new Date(tx.created_at).toLocaleDateString('en-IN')}</td>
                      <td>{tx.description}</td>
                      <td>
                        <span className={`badge ${tx.transaction_type === 'CREDIT' || tx.transaction_type === 'TRANSFER_IN' ? 'badge-success' : 'badge-danger'}`}>
                          {tx.transaction_type}
                        </span>
                      </td>
                      <td className={tx.transaction_type.includes('CREDIT') || tx.transaction_type.includes('IN') ? 'text-success' : 'text-danger'}>
                        {tx.transaction_type.includes('CREDIT') || tx.transaction_type.includes('IN') ? '+' : '-'}₹{parseFloat(tx.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td>₹{parseFloat(tx.balance_after).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="dashboard-section">
          <h2>Quick Actions</h2>
          <div className="quick-actions">
            <button className="quick-action-btn" onClick={() => navigate('/transfer')}>
              <span className="quick-action-icon">💸</span>
              <span>Transfer Money</span>
            </button>
            <button className="quick-action-btn" onClick={() => navigate('/accounts')}>
              <span className="quick-action-icon">🏦</span>
              <span>View Accounts</span>
            </button>
            <button className="quick-action-btn" onClick={() => navigate('/transactions')}>
              <span className="quick-action-icon">📋</span>
              <span>Transaction History</span>
            </button>
            <button className="quick-action-btn" onClick={() => navigate('/profile')}>
              <span className="quick-action-icon">👤</span>
              <span>My Profile</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
