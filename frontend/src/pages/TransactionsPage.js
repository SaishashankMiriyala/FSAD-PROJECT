import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { bankingAPI } from '../services/api';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';

function TransactionsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [accountId, setAccountId] = useState(location.state?.accountId || '');

  useEffect(() => {
    loadTransactions();
  }, [accountId, filter]);

  const loadTransactions = async () => {
    try {
      setLoading(true);
      const params = { limit: 100 };
      if (accountId) params.accountId = accountId;

      const response = await bankingAPI.getTransactionHistory(params);
      let data = response.data.data || [];

      if (filter !== 'all') {
        data = data.filter(tx =>
          filter === 'credit' ? tx.transaction_type.includes('CREDIT') :
          filter === 'debit' ? tx.transaction_type.includes('DEBIT') : true
        );
      }

      setTransactions(data);
    } catch (error) {
      console.error('Failed to load transactions:', error);
      toast.error('Failed to load transactions');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getTransactionIcon = (type) => {
    if (type.includes('CREDIT') || type.includes('IN')) return '📥';
    if (type.includes('DEBIT') || type.includes('OUT')) return '📤';
    return '💰';
  };

  if (loading) {
    return (
      <div className="dashboard-page">
        <Navbar user={user} onLogout={handleLogout} />
        <div className="container">
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading transactions...</p>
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
          <h1 className="page-title">Transaction History</h1>
          <p className="page-subtitle">View all your transactions</p>
        </div>

        {/* Filters */}
        <div className="filters-bar">
          <select
            className="form-input"
            style={{ width: 'auto', display: 'inline-block' }}
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            <option value="">All Accounts</option>
            {/* Would need accounts loaded to populate this */}
          </select>

          <div className="btn-group">
            <button
              className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFilter('all')}
            >
              All
            </button>
            <button
              className={`btn btn-sm ${filter === 'credit' ? 'btn-success' : 'btn-secondary'}`}
              onClick={() => setFilter('credit')}
            >
              Credits
            </button>
            <button
              className={`btn btn-sm ${filter === 'debit' ? 'btn-danger' : 'btn-secondary'}`}
              onClick={() => setFilter('debit')}
            >
              Debits
            </button>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="card">
          {transactions.length === 0 ? (
            <div className="empty-state">
              <p className="text-muted">No transactions found</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Reference</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Balance After</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.history_id}>
                      <td>
                        <div>{new Date(tx.created_at).toLocaleDateString('en-IN')}</div>
                        <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                          {new Date(tx.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td>
                        <div>{tx.description}</div>
                        {tx.counterparty_name && (
                          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                            {tx.counterparty_name}
                          </div>
                        )}
                      </td>
                      <td className="text-muted">{tx.transaction_id?.slice(0, 12)}...</td>
                      <td>
                        <span className={`badge ${
                          tx.transaction_type === 'CREDIT' || tx.transaction_type === 'TRANSFER_IN'
                            ? 'badge-success'
                            : 'badge-danger'
                        }`}>
                          {tx.transaction_type}
                        </span>
                      </td>
                      <td className={
                        tx.transaction_type.includes('CREDIT') || tx.transaction_type.includes('IN')
                          ? 'text-success'
                          : 'text-danger'
                      }>
                        <strong>
                          {tx.transaction_type.includes('CREDIT') || tx.transaction_type.includes('IN') ? '+' : '-'}
                          ₹{parseFloat(tx.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </strong>
                      </td>
                      <td>
                        ₹{parseFloat(tx.balance_after).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default TransactionsPage;
