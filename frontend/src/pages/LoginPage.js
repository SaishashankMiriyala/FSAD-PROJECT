import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

function LoginPage() {
  const navigate = useNavigate();
  const { login, mfaRequired, mfaType, verifyMFA } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [otp, setOtp] = useState('');
  const [showMFA, setShowMFA] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});

    try {
      const result = await login(formData.email, formData.password);

      if (result.mfaRequired) {
        setShowMFA(true);
        toast.info(`Please enter your ${result.mfaType.toLowerCase()} OTP`);
      } else {
        toast.success('Login successful!');
        navigate('/dashboard');
      }
    } catch (error) {
      setErrors({ general: error.message });
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleMFAVerify = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await verifyMFA(otp);
      toast.success('MFA verified successfully!');
      navigate('/dashboard');
    } catch (error) {
      setErrors({ otp: error.message });
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (showMFA) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card">
            <div className="auth-header">
              <div className="auth-logo">🔐</div>
              <h1>Multi-Factor Authentication</h1>
              <p>Enter the verification code sent to your {mfaType?.toLowerCase()}</p>
            </div>

            <form onSubmit={handleMFAVerify}>
              <div className="form-group">
                <label className="form-label">Verification Code</label>
                <input
                  type="text"
                  className={`form-input ${errors.otp ? 'error' : ''}`}
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  maxLength="6"
                  autoFocus
                />
                {errors.otp && <span className="form-error">{errors.otp}</span>}
              </div>

              <button type="submit" className="btn btn-primary btn-lg" disabled={loading || otp.length !== 6}>
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>

              <p className="auth-footer-text">
                <Link to="/login">← Back to Login</Link>
              </p>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <div className="auth-logo">🏦</div>
            <h1>Secure Bank</h1>
            <p>Sign in to access your account</p>
          </div>

          {errors.general && (
            <div className="alert alert-danger">{errors.general}</div>
          )}

          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label" htmlFor="email">Email Address</label>
              <input
                type="email"
                id="email"
                name="email"
                className={`form-input ${errors.email ? 'error' : ''}`}
                placeholder="your@email.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
              {errors.email && <span className="form-error">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                name="password"
                className={`form-input ${errors.password ? 'error' : ''}`}
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                required
              />
              {errors.password && <span className="form-error">{errors.password}</span>}
            </div>

            <div className="form-group">
              <div className="d-flex justify-content-between align-items-center">
                <label className="checkbox-label">
                  <input type="checkbox" /> Remember me
                </label>
                <Link to="/forgot-password" className="forgot-link">Forgot Password?</Link>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="auth-footer-text">
            Don't have an account? <Link to="/register">Create Account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
