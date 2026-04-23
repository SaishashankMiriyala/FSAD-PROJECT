import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI, bankingAPI } from '../services/api';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import QRCode from 'qrcode.react';

function ProfilePage() {
  const navigate = useNavigate();
  const { user, logout, setupTOTP, enableTOTP, disableMFA, getMFAStatus } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [mfaStatus, setMfaStatus] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showTOTPSetup, setShowTOTPSetup] = useState(false);
  const [totpSecret, setTotpSecret] = useState(null);
  const [totpToken, setTotpToken] = useState('');
  const [activeTab, setActiveTab] = useState('profile');

  useEffect(() => {
    loadProfileData();
  }, []);

  const loadProfileData = async () => {
    try {
      const [accountsRes, mfaRes] = await Promise.all([
        bankingAPI.getAccounts(),
        getMFAStatus()
      ]);
      setAccounts(accountsRes.data.data);
      setMfaStatus(mfaRes.data.data || []);
    } catch (error) {
      console.error('Failed to load profile data');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleSetupTOTP = async () => {
    try {
      const result = await setupTOTP();
      setTotpSecret(result.data.data);
      setShowTOTPSetup(true);
    } catch (error) {
      toast.error(error.message || 'Failed to setup TOTP');
    }
  };

  const handleEnableTOTP = async () => {
    if (!totpToken || totpToken.length !== 6) {
      toast.error('Please enter a valid 6-digit code');
      return;
    }

    try {
      await enableTOTP(totpSecret.secret);
      toast.success('TOTP enabled successfully');
      setShowTOTPSetup(false);
      setTotpSecret(null);
      loadProfileData();
    } catch (error) {
      toast.error(error.message || 'Failed to enable TOTP');
    }
  };

  const handleDisableTOTP = async () => {
    if (!window.confirm('Are you sure you want to disable TOTP authentication?')) {
      return;
    }

    try {
      await disableMFA('TOTP');
      toast.success('TOTP disabled successfully');
      loadProfileData();
    } catch (error) {
      toast.error(error.message || 'Failed to disable TOTP');
    }
  };

  const hasTOTP = mfaStatus.some(m => m.mfa_type === 'TOTP' && m.is_enabled);

  return (
    <div className="dashboard-page">
      <Navbar user={user} onLogout={handleLogout} />

      <div className="container">
        <div className="page-header">
          <h1 className="page-title">My Profile</h1>
          <p className="page-subtitle">Manage your account settings</p>
        </div>

        {/* Tabs */}
        <div className="tabs">
          <button
            className={`tab ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            Profile Info
          </button>
          <button
            className={`tab ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            Security
          </button>
          <button
            className={`tab ${activeTab === 'accounts' ? 'active' : ''}`}
            onClick={() => setActiveTab('accounts')}
          >
            Accounts
          </button>
        </div>

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Personal Information</h3>
            </div>
            <div className="profile-grid">
              <div className="profile-field">
                <label>Name</label>
                <p>{user?.firstName} {user?.lastName}</p>
              </div>
              <div className="profile-field">
                <label>Email</label>
                <p>{user?.email}</p>
              </div>
              <div className="profile-field">
                <label>User ID</label>
                <p>#{user?.userId}</p>
              </div>
              <div className="profile-field">
                <label>Member Since</label>
                <p>{user?.created_at ? new Date(user.created_at).toLocaleDateString('en-IN') : 'N/A'}</p>
              </div>
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="security-sections">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Multi-Factor Authentication</h3>
              </div>
              <div className="mfa-status">
                <div className="mfa-item">
                  <div className="mfa-info">
                    <span className="mfa-icon">📧</span>
                    <div>
                      <strong>Email OTP</strong>
                      <p className="text-muted">Receive OTP via email for login</p>
                    </div>
                  </div>
                  <span className={`badge ${hasTOTP ? 'badge-success' : 'badge-warning'}`}>
                    {hasTOTP ? 'Enabled' : 'Not Configured'}
                  </span>
                </div>

                <div className="mfa-item">
                  <div className="mfa-info">
                    <span className="mfa-icon">📱</span>
                    <div>
                      <strong>Authenticator App (TOTP)</strong>
                      <p className="text-muted">Use Google Authenticator or similar app</p>
                    </div>
                  </div>
                  {hasTOTP ? (
                    <button className="btn btn-danger btn-sm" onClick={handleDisableTOTP}>
                      Disable
                    </button>
                  ) : (
                    <button className="btn btn-primary btn-sm" onClick={handleSetupTOTP}>
                      Setup
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Change Password</h3>
              </div>
              <p className="text-muted">Password change functionality coming soon.</p>
            </div>
          </div>
        )}

        {/* Accounts Tab */}
        {activeTab === 'accounts' && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Your Accounts</h3>
            </div>
            <div className="accounts-list">
              {accounts.map((account) => (
                <div key={account.account_id} className="account-item">
                  <div className="account-item-header">
                    <span className="account-type-badge">{account.account_type}</span>
                    <span className={`badge ${account.is_active ? 'badge-success' : 'badge-danger'}`}>
                      {account.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="account-item-number">
                    Account: {account.account_number}
                  </div>
                  <div className="account-item-balance">
                    Balance: ₹{parseFloat(account.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <div className="account-item-date">
                    Opened: {new Date(account.created_at).toLocaleDateString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TOTP Setup Modal */}
        {showTOTPSetup && totpSecret && (
          <div className="modal-overlay">
            <div className="modal">
              <div className="modal-header">
                <h3>Setup Authenticator App</h3>
                <button className="modal-close" onClick={() => setShowTOTPSetup(false)}>×</button>
              </div>
              <div className="modal-body">
                <ol className="setup-steps">
                  <li>Install Google Authenticator, Authy, or similar app on your phone</li>
                  <li>Scan the QR code below or enter the secret manually</li>
                  <li>Enter the 6-digit code from the app to verify</li>
                </ol>

                <div className="qr-container">
                  <QRCode value={totpSecret.otpauth_url} size={200} />
                </div>

                <div className="secret-container">
                  <label>Secret Key (for manual entry)</label>
                  <code>{totpSecret.secret}</code>
                </div>

                <div className="form-group">
                  <label className="form-label">Enter 6-digit code from app</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="000000"
                    maxLength="6"
                    value={totpToken}
                    onChange={(e) => setTotpToken(e.target.value.replace(/\D/g, ''))}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setShowTOTPSetup(false)}>Cancel</button>
                <button className="btn btn-primary" onClick={handleEnableTOTP}>Verify & Enable</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ProfilePage;
