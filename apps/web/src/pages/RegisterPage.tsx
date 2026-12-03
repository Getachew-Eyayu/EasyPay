import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Building2, Lock, Mail, Phone, User, ShieldCheck } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    organizationName: '',
    businessPhone: '+251',
    businessCategory: 'Higher Education',
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Client-side quick checks for instant helpful feedback
    if (formData.businessPhone.trim().length < 7) {
      setError('Please provide a complete business phone number (at least 7 digits, e.g. +251911223344).');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (!/[A-Z]/.test(formData.password)) {
      setError('Password must contain at least one uppercase letter (e.g. A-Z).');
      return;
    }

    if (!/[0-9]/.test(formData.password)) {
      setError('Password must contain at least one number (e.g. 0-9).');
      return;
    }

    setIsLoading(true);
    try {
      await register(formData);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please check form inputs.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl shadow-gray-200/50 border border-gray-200/80 p-8 space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#5547E8] text-white flex items-center justify-center font-bold text-2xl mx-auto shadow-md shadow-[#5547E8]/20">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Register Organization</h1>
          <p className="text-xs text-gray-500">
            Create an EasyPay merchant account for your enterprise or institution.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Organization / Business Name</label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="e.g. Addis Ababa University"
                value={formData.organizationName}
                onChange={(e) => setFormData({ ...formData, organizationName: e.target.value })}
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Business Category</label>
            <select
              value={formData.businessCategory}
              onChange={(e) => setFormData({ ...formData, businessCategory: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
            >
              <option value="Higher Education">Higher Education (University / College)</option>
              <option value="E-Commerce">E-Commerce & Online Retail</option>
              <option value="Hospitality">Hotels & Tourism</option>
              <option value="Financial Services">Financial Services & Microfinance</option>
              <option value="Healthcare">Healthcare & Hospitals</option>
              <option value="Other">Other Business</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Admin Full Name</label>
            <div className="relative">
              <User className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Dr. Bekele Tessema"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Business Work Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="email"
                placeholder="admin@aau.edu.et"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Business Phone Number</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="+251911223344"
                value={formData.businessPhone}
                onChange={(e) => setFormData({ ...formData, businessPhone: e.target.value })}
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
            </div>
            <p className="text-[10px] text-gray-400 mt-0.5">Include full phone number with country code (e.g. +251911223344)</p>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
            </div>
            <p className="text-[10px] text-gray-400 mt-0.5">Must be at least 8 characters, with at least 1 uppercase letter and 1 number</p>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] disabled:opacity-60 transition-all shadow-sm shadow-[#5547E8]/20"
          >
            {isLoading ? 'Creating Account...' : 'Complete Registration'}
          </button>
        </form>

        <div className="text-center pt-2 border-t border-gray-100 text-xs text-gray-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#5547E8] hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
