import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaType, setMfaType] = useState(null);

  useEffect(() => {
    // Check for stored user on mount
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (storedUser && token) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (error) {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const response = await authAPI.login({ email, password });
      const { user: userData, token, refreshToken, mfaRequired: mfaReq, mfaType: mfaT } = response.data.data;

      if (mfaReq) {
        setMfaRequired(true);
        setMfaType(mfaT);
        return { mfaRequired: true, mfaType: mfaT };
      }

      localStorage.setItem('token', token);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('user', JSON.stringify(userData));

      setUser(userData);
      setMfaRequired(false);
      setMfaType(null);

      return { success: true, user: userData };
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Login failed');
    }
  };

  const verifyMFA = async (otp) => {
    try {
      await authAPI.verifyOTP(otp, 'LOGIN');

      const token = localStorage.getItem('token');
      const refreshToken = localStorage.getItem('refreshToken');
      const user = JSON.parse(localStorage.getItem('user'));

      setMfaRequired(false);
      setMfaType(null);

      return { success: true, user };
    } catch (error) {
      throw new Error(error.response?.data?.message || 'OTP verification failed');
    }
  };

  const register = async (userData) => {
    try {
      const response = await authAPI.register(userData);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Registration failed');
    }
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setUser(null);
      setMfaRequired(false);
      setMfaType(null);
    }
  };

  const setupTOTP = async () => {
    try {
      const response = await authAPI.setupTOTP();
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'TOTP setup failed');
    }
  };

  const enableTOTP = async (token) => {
    try {
      const response = await authAPI.enableTOTP(token);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'TOTP enable failed');
    }
  };

  const disableMFA = async (mfaType) => {
    try {
      const response = await authAPI.disableMFA(mfaType);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'MFA disable failed');
    }
  };

  const getMFAStatus = async () => {
    try {
      const response = await authAPI.getMFAStatus();
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to get MFA status');
    }
  };

  const value = {
    user,
    loading,
    mfaRequired,
    mfaType,
    login,
    verifyMFA,
    register,
    logout,
    setupTOTP,
    enableTOTP,
    disableMFA,
    getMFAStatus,
    isAuthenticated: !!user && !mfaRequired
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
