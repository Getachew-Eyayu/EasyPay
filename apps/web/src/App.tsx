import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LandingPage } from './pages/LandingPage';
import { OverviewPage } from './pages/OverviewPage';
import { PaymentRequestsPage } from './pages/PaymentRequestsPage';
import { VerifyPaymentPage } from './pages/VerifyPaymentPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { ProvidersPage } from './pages/ProvidersPage';
import { WebhooksPage } from './pages/WebhooksPage';
import { ApiKeysPage } from './pages/ApiKeysPage';
import { DeveloperDocsPage } from './pages/DeveloperDocsPage';
import { SandboxPage } from './pages/SandboxPage';
import { AdminPage } from './pages/AdminPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CheckoutManagementPage } from './pages/CheckoutManagementPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FC]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5547E8]"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/welcome" replace />;
  }

  return <>{children}</>;
};

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FC]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5547E8]"></div>
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Pages */}
          <Route path="/welcome" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/docs" element={<DeveloperDocsPage />} />
          <Route path="/pay/:sessionId" element={<CheckoutPage />} />
          <Route path="/checkout/:sessionId" element={<CheckoutPage />} />

          {/* Protected Merchant & Admin Dashboard */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<OverviewPage />} />
            <Route path="payment-requests" element={<PaymentRequestsPage />} />
            <Route path="checkout" element={<CheckoutManagementPage />} />
            <Route path="verify-payment" element={<VerifyPaymentPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="providers" element={<ProvidersPage />} />
            <Route path="webhooks" element={<WebhooksPage />} />
            <Route path="api-keys" element={<ApiKeysPage />} />
            <Route path="developer-docs" element={<DeveloperDocsPage />} />
            <Route path="sandbox" element={<SandboxPage />} />
            <Route
              path="admin"
              element={
                <AdminRoute>
                  <AdminPage />
                </AdminRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
