import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { SUPPORTED_PROVIDERS } from '@easypay/shared';
import {
  Building2,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ExternalLink,
  Shield,
  Layers,
  Settings,
  CreditCard,
  Smartphone,
} from 'lucide-react';

export const ProvidersPage: React.FC = () => {
  const [providers, setProviders] = useState<any[]>([]);
  const [receivingAccounts, setReceivingAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState('CBE');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountIdentifier, setAccountIdentifier] = useState('');
  const [isDefault, setIsDefault] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [provList, accounts] = await Promise.all([
        api.providers.list(),
        api.providers.listReceivingAccounts(),
      ]);
      setProviders(provList);
      setReceivingAccounts(accounts);
    } catch (err: any) {
      console.error(err);
      setMessage({ type: 'error', text: 'Failed to load providers.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    setMessage(null);

    try {
      await api.providers.addReceivingAccount({
        providerCode: selectedProvider,
        accountName,
        accountNumber,
        accountIdentifier: accountIdentifier || undefined,
        isDefault,
      });

      setMessage({ type: 'success', text: 'Receiving account added successfully.' });
      setIsModalOpen(false);
      setAccountName('');
      setAccountNumber('');
      setAccountIdentifier('');
      loadData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to add receiving account.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteAccount = async (id: string) => {
    if (!confirm('Are you sure you want to deactivate this receiving account?')) return;
    try {
      await api.providers.deleteReceivingAccount(id);
      loadData();
      setMessage({ type: 'success', text: 'Receiving account deactivated.' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to deactivate account.' });
    }
  };

  const handleToggleProvider = async (code: string, currentEnabled: boolean) => {
    try {
      await api.providers.updateConfig(code, { isEnabled: !currentEnabled });
      loadData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to update provider status.' });
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Payment Providers</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage supported Ethiopian banks, configure receiving accounts, and review verification endpoints.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] shadow-sm transition-all shadow-[#5547E8]/20"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Receiving Account
        </button>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl text-sm font-medium border ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Configured Receiving Accounts Section */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6">
        <div className="flex items-center justify-between mb-5 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-bold text-gray-900">Configured Receiving Accounts</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              EasyPay checks incoming transaction receipt details against these merchant accounts.
            </p>
          </div>
          <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
            {receivingAccounts.length} Active Accounts
          </span>
        </div>

        {receivingAccounts.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed border-gray-200">
            <CreditCard className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-gray-700">No receiving accounts configured yet</p>
            <p className="text-xs text-gray-500 mt-1">
              Add your CBE account number or Telebirr till so automated verification can match customer transfers.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="mt-4 inline-flex items-center text-xs font-semibold text-[#5547E8] hover:underline"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Configure first account
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {receivingAccounts.map((acc) => (
              <div
                key={acc.id}
                className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 hover:bg-white hover:border-[#5547E8]/30 transition-all relative group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#5547E8] bg-[#5547E8]/10 px-2 py-0.5 rounded">
                    {acc.providerCode}
                  </span>
                  {acc.isDefault && (
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      Default
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  <p className="font-mono font-bold text-gray-900 text-sm tracking-wide">
                    {acc.accountNumber}
                  </p>
                  <p className="text-xs text-gray-600 mt-0.5">{acc.accountName}</p>
                  {acc.accountIdentifier && (
                    <p className="text-[11px] text-gray-400 font-mono mt-0.5">
                      ID: {acc.accountIdentifier}
                    </p>
                  )}
                </div>

                <button
                  onClick={() => handleDeleteAccount(acc.id)}
                  className="mt-3 text-xs text-red-500 hover:text-red-700 font-medium flex items-center transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1" />
                  Deactivate
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Supported Bank Providers Directory */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6">
        <div className="mb-6">
          <h2 className="text-base font-bold text-gray-900">Supported Bank & Payment Providers</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Real-time status of Ethiopian financial endpoints and evidence submission methods.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {providers.map((provider) => (
            <div
              key={provider.code}
              className={`rounded-xl border p-5 transition-all ${
                provider.isEnabled
                  ? 'border-gray-200 bg-white hover:border-[#5547E8]/40'
                  : 'border-gray-200/60 bg-gray-50 opacity-75'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center font-bold text-xs text-[#5547E8]">
                    {provider.code}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">{provider.displayName}</h3>
                    <span className="text-[11px] text-gray-500">{provider.category}</span>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    provider.isConfigured
                      ? provider.isGeoRestricted
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {provider.isConfigured
                    ? provider.isGeoRestricted
                      ? 'GEO RESTRICTED'
                      : 'ACTIVE'
                    : 'NOT CONFIGURED'}
                </span>
              </div>

              <div className="mt-4 pt-3 border-t border-gray-100 text-xs space-y-2">
                <div className="flex justify-between text-gray-600">
                  <span>Supported Evidence:</span>
                  <span className="font-medium text-gray-800">
                    {provider.supportedMethods.join(', ')}
                  </span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Merchant Accounts:</span>
                  <span className="font-medium text-[#5547E8]">
                    {provider.receivingAccounts?.length || 0} configured
                  </span>
                </div>
                {provider.defaultEndpoint && (
                  <div className="text-[11px] text-gray-400 font-mono truncate">
                    Endpoint: {provider.defaultEndpoint}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={provider.isEnabled}
                    onChange={() => handleToggleProvider(provider.code, provider.isEnabled)}
                    className="rounded border-gray-300 text-[#5547E8] focus:ring-[#5547E8]"
                  />
                  <span className="text-xs font-semibold text-gray-700">
                    {provider.isEnabled ? 'Enabled for Merchant' : 'Disabled'}
                  </span>
                </label>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal: Add Receiving Account */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-gray-900">Add Bank Receiving Account</h3>
            <p className="text-xs text-gray-500 mt-1">
              Provide your official account or mobile till number where customer payments will be received.
            </p>

            <form onSubmit={handleAddAccount} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Bank / Payment Provider
                </label>
                <select
                  value={selectedProvider}
                  onChange={(e) => setSelectedProvider(e.target.value)}
                  className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                >
                  {SUPPORTED_PROVIDERS.map((prov) => (
                    <option key={prov.code} value={prov.code}>
                      {prov.name} ({prov.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Account Holder / Label Name
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="e.g. AAU Student Tuition Collection"
                  className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Account Number / Till Number
                </label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="e.g. 1000123456789 or Telebirr till"
                  className="w-full text-sm font-mono rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Account Identifier / Shortcode (Optional)
                </label>
                <input
                  type="text"
                  value={accountIdentifier}
                  onChange={(e) => setAccountIdentifier(e.target.value)}
                  placeholder="e.g. SHORTCODE-01"
                  className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="isDefault"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="rounded border-gray-300 text-[#5547E8] focus:ring-[#5547E8]"
                />
                <label htmlFor="isDefault" className="text-xs text-gray-700 font-medium">
                  Set as default receiving account for this provider
                </label>
              </div>

              <div className="mt-6 flex justify-end space-x-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] disabled:opacity-60 shadow-sm"
                >
                  {actionLoading ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
