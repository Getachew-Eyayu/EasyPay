import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Building2, Lock, Mail, ArrowRight, ShieldCheck } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const fillMerchantDemo = () => {
    setEmail('admin@aau.edu.et');
    setPassword('Password123!');
  };

  const fillAdminDemo = () => {
    setEmail('admin@easypay.et');
    setPassword('Admin123!');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl shadow-gray-200/50 border border-gray-200/80 p-8 space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#5547E8] text-white flex items-center justify-center font-bold text-2xl mx-auto shadow-md shadow-[#5547E8]/20">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Sign in to EasyPay</h1>
          <p className="text-xs text-gray-500">
            Payment Verification as a Service (PVaaS)
          </p>
        </div>

        {/* Demo Fill Options */}
        <div className="p-3 bg-[#5547E8]/5 border border-[#5547E8]/15 rounded-xl space-y-2 text-xs">
          <span className="font-bold text-[#5547E8] block">Quick Testing Accounts</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={fillMerchantDemo}
              className="flex-1 py-1.5 px-2 bg-white hover:bg-gray-50 text-gray-700 font-semibold rounded-lg text-[11px] border border-gray-200 shadow-xs"
            >
              Merchant (AAU)
            </button>
            <button
              type="button"
              onClick={fillAdminDemo}
              className="flex-1 py-1.5 px-2 bg-white hover:bg-gray-50 text-gray-700 font-semibold rounded-lg text-[11px] border border-gray-200 shadow-xs"
            >
              Platform Admin
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Work Email Address
            </label>
            <div className="relative">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@aau.edu.et"
                className="w-full text-sm rounded-lg border border-gray-200 pl-10 pr-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
              <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-sm rounded-lg border border-gray-200 pl-10 pr-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
              <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 rounded-lg text-sm font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] disabled:opacity-60 transition-all shadow-sm shadow-[#5547E8]/20"
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="text-center pt-2 border-t border-gray-100 text-xs text-gray-500">
          New to EasyPay?{' '}
          <Link to="/register" className="font-semibold text-[#5547E8] hover:underline">
            Register your organization
          </Link>
        </div>
      </div>
    </div>
  );
};
