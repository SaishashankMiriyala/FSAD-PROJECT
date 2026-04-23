import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { adminAPI } from '../services/api';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';

function AdminPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [suspiciousActivities, setSuspiciousActivities] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const [statsRes, usersRes, transactionsRes, suspiciousRes] = await Promise.all([
        adminAPI.getSystemStats(),
        adminAPI.getAllUsers({ limit: 50 }),
        adminAPI.getRecentTransactions({ limit: 20 }),
        adminAPI.getSuspiciousActivities({ days: 7 })
      ]);

      setStats(statsRes.data.data);
      setUsers(usersRes.data.data.users);
      setRecentTransactions(transactionsRes.data.data);
      setSuspiciousActivities(suspiciousRes.data.data);
    } catch (error) {
      console.error('Failed to load admin data:', error);
      toast.error('Failed to load admin dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleToggleUserStatus = async (userId, currentStatus) => {
    try {
      await adminAPI.toggleUserStatus(userId, !currentStatus);
      toast.success(`User ${!currentStatus ? 'activated' : 'deactivated'}`);
      loadAdminData();
    } catch (error) {
      toast.error('Failed to update user status');
    }
  };

  const handleToggleUserLock = async (userId, currentLocked) => {
    try {
      await adminAPI.toggleUserLock(userId, !currentLocked);
      toast.success(`User ${!currentLocked ? 'locked' : 'unlocked'}`);
      loadAdminData();
    } catch (error) {
      toast.error('Failed to update user lock status');
    }
  };

  const filteredUsers = users.filter(u =>
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.last_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="dashboard-page">
        <Navbar user={user} onLogout={handleLogout} />
        <div className="container">
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading admin dashboard...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-page admin-page">
      <Navbar user={user} onLogout={handleLogout} />

      <div className="container">
        <div className="page-header">
          <h1 className="page-title">Admin Dashboard</h1>
          <p className="page-subtitle">System overview and user management</p>
        </div>

        {/* Stats Grid */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">👥</div>
            <div className="stat-info">
              <span className="stat-label">Active Users</span>
              <span className="stat-value">{stats?.active_users || 0}</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">🔒</div>
            <div className="stat-info">
              <span className="stat-label">Locked Accounts</span>
              <span className="stat-value">{stats?.locked_users || 0}</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">💰</div>
            <div className="stat-info">
              <span className="stat-label">Total Deposits</span>
              <span className="stat-value">₹{stats?.total_deposits?.toLocaleString('en-IN') || '0'}</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">📊</div>
            <div className="stat-info">
              <span className="stat-label">Today's Volume</span>
              <span className="stat-value">₹{stats?.today_transfer_volume?.toLocaleString('en-IN') || '0'}</span>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="tabs mt-3">
          <button
            className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            Overview
          </button>
          <button
            className={`tab ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            Users
          </button>
          <button
            className={`tab ${activeTab === 'transactions' ? 'active' : ''}`}
            onClick={() => setActiveTab('transactions')}
          >
            Transactions
          </button>
          <button
            className={`tab ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            Security
          </button>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="admin-overview">
            <div className="row">
              <div className="col">
                <div className="card">
                  <div className="card-header">
                    <h3 className="card-title">Recent Suspicious Activities</h3>
                  </div>
                  {suspiciousActivities.length === 0 ? (
                    <p className="text-muted">No suspicious activities detected</p>
                  ) : (
                    <ul className="activity-list">
                      {suspiciousActivities.slice(0, 5).map((activity, idx) => (
                        <li key={idx} className="activity-item">
                          <span className="activity-icon">⚠️</span>
                          <div className="activity-info">
                            <strong>{activity.action}</strong>
                            <p className="text-muted">{activity.email || 'Unknown'} - {activity.ip_address}</p>
                          </div>
                          <span className="activity-time">
                            {new Date(activity.created_at).toLocaleDateString('en-IN')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <div className="col">
                <div className="card">
                  <div className="card-header">
                    <h3 className="card-title">System Health</h3>
                  </div>
                  <div className="system-health">
                    <div className="health-item">
                      <span>API Status</span>
                      <span className="badge badge-success">Operational</span>
                    </div>
                    <div className="health-item">
                      <span>Database</span>
                      <span className="badge badge-success">Connected</span>
                    </div>
                    <div className="health-item">
                      <span>Today's Transactions</span>
                      <strong>{stats?.today_transactions || 0}</strong>
                    </div>
                    <div className="health-item">
                      <span>Failed Attempts Today</span>
                      <strong className="text-danger">{stats?.today_failures || 0}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">User Management</h3>
              <input
                type="text"
                className="form-input"
                placeholder="Search users..."
                style={{ width: '250px' }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Accounts</th>
                    <th>Total Balance</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u.user_id}>
                      <td>{u.first_name} {u.last_name}</td>
                      <td>{u.email}</td>
                      <td>{u.account_count}</td>
                      <td>₹{parseFloat(u.total_balance).toLocaleString('en-IN')}</td>
                      <td>
                        <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                        {u.is_locked && (
                          <span className="badge badge-warning ml-2">Locked</span>
                        )}
                      </td>
                      <td>
                        <button
                          className="btn btn-sm btn-secondary"
                          onClick={() => handleToggleUserStatus(u.user_id, u.is_active)}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          className="btn btn-sm btn-warning ml-2"
                          onClick={() => handleToggleUserLock(u.user_id, u.is_locked)}
                        >
                          {u.is_locked ? 'Unlock' : 'Lock'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Transactions Tab */}
        {activeTab === 'transactions' && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Recent Transactions</h3>
            </div>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Type</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTransactions.map((tx) => (
                    <tr key={tx.transaction_id}>
                      <td>{new Date(tx.created_at).toLocaleString('en-IN')}</td>
                      <td>
                        <span className={`badge ${
                          tx.transaction_type === 'TRANSFER_IN' || tx.transaction_type === 'CREDIT'
                            ? 'badge-success'
                            : 'badge-danger'
                        }`}>
                          {tx.transaction_type}
                        </span>
                      </td>
                      <td>{tx.from_account || '-'}</td>
                      <td>{tx.to_account || '-'}</td>
                      <td>₹{parseFloat(tx.amount).toLocaleString('en-IN')}</td>
                      <td>
                        <span className={`badge ${
                          tx.status === 'COMPLETED' ? 'badge-success' :
                          tx.status === 'FAILED' ? 'badge-danger' :
                          'badge-warning'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Security Audit Logs</h3>
            </div>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>IP Address</th>
                    <th>Status</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {suspiciousActivities.map((log) => (
                    <tr key={log.log_id}>
                      <td>{new Date(log.created_at).toLocaleString('en-IN')}</td>
                      <td>{log.email || 'System'}</td>
                      <td>{log.action}</td>
                      <td>{log.ip_address || '-'}</td>
                      <td>
                        <span className={`badge ${
                          log.status === 'SUCCESS' ? 'badge-success' :
                          log.status === 'FAILURE' ? 'badge-danger' :
                          'badge-warning'
                        }`}>
                          {log.status}
                        </span>
                      </td>
                      <td>{log.details || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminPage;
