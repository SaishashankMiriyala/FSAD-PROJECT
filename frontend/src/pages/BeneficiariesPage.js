import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { bankingAPI } from '../services/api';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';

function BeneficiariesPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    accountNumber: '',
    beneficiaryName: '',
    bankName: '',
    ifscCode: ''
  });

  useEffect(() => {
    loadBeneficiaries();
  }, []);

  const loadBeneficiaries = async () => {
    try {
      const response = await bankingAPI.getBeneficiaries();
      setBeneficiaries(response.data.data);
    } catch (error) {
      toast.error('Failed to load beneficiaries');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAddBeneficiary = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await bankingAPI.addBeneficiary({
        accountNumber: formData.accountNumber,
        beneficiaryName: formData.beneficiaryName,
        bankName: formData.bankName,
        ifscCode: formData.ifscCode
      });
      toast.success('Beneficiary added successfully');
      setShowAddModal(false);
      loadBeneficiaries();
      setFormData({ accountNumber: '', beneficiaryName: '', bankName: '', ifscCode: '' });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add beneficiary');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBeneficiary = async (beneficiaryId) => {
    if (!window.confirm('Are you sure you want to remove this beneficiary?')) {
      return;
    }

    try {
      await bankingAPI.deleteBeneficiary(beneficiaryId);
      toast.success('Beneficiary removed');
      loadBeneficiaries();
    } catch (error) {
      toast.error('Failed to remove beneficiary');
    }
  };

  return (
    <div className="dashboard-page">
      <Navbar user={user} onLogout={handleLogout} />

      <div className="container">
        <div className="page-header">
          <h1 className="page-title">Saved Beneficiaries</h1>
          <p className="page-subtitle">Manage your frequent transfer recipients</p>
        </div>

        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
            + Add New Beneficiary
          </button>
        </div>

        {beneficiaries.length === 0 ? (
          <div className="card empty-state">
            <p className="text-muted">No beneficiaries saved yet.</p>
            <p className="text-muted">Add beneficiaries to quickly transfer money to frequent recipients.</p>
          </div>
        ) : (
          <div className="beneficiaries-grid">
            {beneficiaries.map((ben) => (
              <div key={ben.beneficiary_id} className="beneficiary-card">
                <div className="beneficiary-header">
                  <div className="beneficiary-avatar">
                    {ben.beneficiary_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="beneficiary-info">
                    <h4>{ben.beneficiary_name}</h4>
                    <p className="text-muted">Account: {ben.account_number}</p>
                  </div>
                </div>
                <div className="beneficiary-details">
                  {ben.bank_name && <p>Bank: {ben.bank_name}</p>}
                  {ben.ifsc_code && <p>IFSC: {ben.ifsc_code}</p>}
                </div>
                <div className="beneficiary-actions">
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate('/transfer', { state: { toAccount: ben.account_number } })}
                  >
                    Transfer
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeleteBeneficiary(ben.beneficiary_id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Beneficiary Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Add New Beneficiary</h3>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>×</button>
            </div>
            <form onSubmit={handleAddBeneficiary}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Account Number</label>
                  <input
                    type="text"
                    name="accountNumber"
                    className="form-input"
                    placeholder="Enter account number"
                    value={formData.accountNumber}
                    onChange={handleChange}
                    required
                    pattern="[0-9]{9,18}"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Beneficiary Name</label>
                  <input
                    type="text"
                    name="beneficiaryName"
                    className="form-input"
                    placeholder="Enter name"
                    value={formData.beneficiaryName}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Bank Name (Optional)</label>
                  <input
                    type="text"
                    name="bankName"
                    className="form-input"
                    placeholder="Enter bank name"
                    value={formData.bankName}
                    onChange={handleChange}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">IFSC Code (Optional)</label>
                  <input
                    type="text"
                    name="ifscCode"
                    className="form-input"
                    placeholder="Enter IFSC code"
                    value={formData.ifscCode}
                    onChange={handleChange}
                    pattern="[A-Z]{4}0[A-Z0-9]{6}"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Adding...' : 'Add Beneficiary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default BeneficiariesPage;
