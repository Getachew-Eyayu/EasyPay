import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  LayoutDashboard,
  CreditCard,
  ArrowLeftRight,
  Building2,
  Webhook,
  Key,
  BookOpen,
  FlaskConical,
  LogOut,
  ShieldCheck,
  ShieldAlert,
  Zap,
  ShoppingBag,
} from 'lucide-react';

export const DashboardLayout: React.FC = () => {
  const { user, merchant, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Overview', to: '/', icon: LayoutDashboard },
    { name: 'Payment Requests', to: '/payment-requests', icon: CreditCard },
    { name: 'Hosted Checkout', to: '/checkout', icon: ShoppingBag },
    { name: 'Verify Payment', to: '/verify-payment', icon: Zap },
    { name: 'Transactions', to: '/transactions', icon: ArrowLeftRight },
    { name: 'Payment Providers', to: '/providers', icon: Building2 },
    { name: 'Webhooks', to: '/webhooks', icon: Webhook },
    { name: 'API Credentials', to: '/api-keys', icon: Key },
    { name: 'Developer Guide', to: '/developer-docs', icon: BookOpen },
    { name: 'Sandbox Tester', to: '/sandbox', icon: FlaskConical },
  ];

  if (user?.role === 'ADMIN') {
    navItems.push({ name: 'Platform Admin', to: '/admin', icon: ShieldAlert });
  }

  return (
    <div className="min-h-screen flex bg-[#F8F9FC]">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200/80 flex flex-col fixed inset-y-0 z-30">
        {/* Brand Logo */}
        <div className="h-16 flex items-center px-6 border-b border-gray-100">
          <div className="w-8 h-8 rounded-xl bg-[#5547E8] flex items-center justify-center text-white font-bold text-sm shadow-sm shadow-[#5547E8]/20">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="ml-3 font-bold text-lg text-gray-900 tracking-tight">EasyPay</span>
          <span className="ml-2 px-1.5 py-0.5 text-[10px] font-bold bg-[#5547E8]/10 text-[#5547E8] rounded">
            PVaaS
          </span>
        </div>

        {/* Merchant Info Badge */}
        <div className="p-3.5 mx-3 my-3 bg-gray-50/80 rounded-xl border border-gray-200/60">
          <div className="flex items-center space-x-2 text-xs font-semibold text-gray-700">
            <Building2 className="w-3.5 h-3.5 text-[#5547E8]" />
            <span className="truncate">{merchant?.organizationName || 'Merchant Account'}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px]">
            <span className="text-gray-500">{user?.role || 'MERCHANT_OWNER'}</span>
            <span className="font-semibold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
              Active
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#5547E8] text-white shadow-sm shadow-[#5547E8]/20'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`
                }
              >
                <Icon className="w-4 h-4 mr-3 flex-shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* User Footer Profile & Sign out */}
        <div className="p-4 border-t border-gray-100">
          <div className="flex items-center justify-between">
            <div className="truncate pr-2">
              <p className="text-xs font-bold text-gray-900 truncate">{user?.fullName || 'User'}</p>
              <p className="text-[11px] text-gray-400 truncate">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 pl-64 flex flex-col min-h-screen">
        <main className="flex-1 p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
