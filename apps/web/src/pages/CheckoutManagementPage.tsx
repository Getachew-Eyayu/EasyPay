import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import {
  CheckoutConfigurationDto,
  DEFAULT_CHECKOUT_CONFIG,
  SUPPORTED_PROVIDERS,
} from '@easypay/shared';
import {
  Palette,
  Eye,
  Sliders,
  History,
  Code,
  Shield,
  Save,
  Check,
  ExternalLink,
  Copy,
  Plus,
  RefreshCw,
  Building2,
  Lock,
  Smartphone,
  AlertCircle,
} from 'lucide-react';

export const CheckoutManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'branding' | 'providers' | 'security' | 'history' | 'integration'
  >('branding');

  const [config, setConfig] = useState<CheckoutConfigurationDto>({
    merchantId: '',
    organizationName: '',
    logoUrl: '',
    brandColor: '#5547E8',
    description: '',
    supportEmail: '',
    supportPhone: '',
    allowedProviders: DEFAULT_CHECKOUT_CONFIG.defaultAllowedProviders,
    allowedReturnUrls: [],
  });

  const [sessions, setSessions] = useState<any[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

  // New Session Test Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedPrId, setSelectedPrId] = useState('');
  const [modalReturnUrl, setModalReturnUrl] = useState('https://university.edu.et/payment/result');
  const [modalCancelUrl, setModalCancelUrl] = useState('https://university.edu.et/payment/cancel');
  const [newCreatedSession, setNewCreatedSession] = useState<any | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const colorPresets = ['#5547E8', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#1E293B', '#8B5CF6'];

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [cfg, sessRes, prRes] = await Promise.all([
        api.checkout.getConfig(),
        api.checkout.listSessions({ limit: 50 }).catch(() => ({ data: [] })),
        api.paymentRequests.list({ limit: 50 }).catch(() => ({ data: [] })),
      ]);

      if (cfg) {
        setConfig({
          ...cfg,
          allowedProviders: cfg.allowedProviders || DEFAULT_CHECKOUT_CONFIG.defaultAllowedProviders,
          allowedReturnUrls: cfg.allowedReturnUrls || [],
        });
      }

      setSessions(sessRes?.data || []);
      const prList = prRes?.data || prRes || [];
      setPaymentRequests(Array.isArray(prList) ? prList : []);
      if (Array.isArray(prList) && prList.length > 0) {
        setSelectedPrId(prList[0].id);
      }
    } catch (err: any) {
      console.error('Failed to load checkout settings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setIsSaving(true);
      setSaveSuccess(false);
      await api.checkout.updateConfig(config);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to save checkout configuration.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleProvider = (code: string) => {
    const current = config.allowedProviders || [];
    if (current.includes(code)) {
      if (current.length === 1) {
        alert('At least one payment provider must remain enabled.');
        return;
      }
      setConfig({ ...config, allowedProviders: current.filter((c) => c !== code) });
    } else {
      setConfig({ ...config, allowedProviders: [...current, code] });
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(id);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // Create Checkout Session from Dashboard
  const handleCreateTestSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setNewCreatedSession(null);

    let targetPrId = selectedPrId;

    // If no payment request exists, create a demo one first
    if (!targetPrId) {
      try {
        const demoPr: any = await api.paymentRequests.create({
          externalId: `EP-${Math.floor(100000 + Math.random() * 900000)}`,
          amount: 2000,
          currency: 'ETB',
          description: 'Course Registration (Demo)',
        });
        targetPrId = demoPr.paymentRequestId || demoPr.id;
      } catch (err: any) {
        setModalError(err.message || 'Failed to generate demo payment request.');
        return;
      }
    }

    try {
      const res: any = await api.checkout.createSession({
        paymentRequestId: targetPrId,
        returnUrl: modalReturnUrl || undefined,
        cancelUrl: modalCancelUrl || undefined,
      });
      setNewCreatedSession(res);
      // Reload sessions list
      const sessRes = await api.checkout.listSessions({ limit: 50 });
      setSessions(sessRes?.data || []);
    } catch (err: any) {
      setModalError(err.message || 'Failed to generate checkout session.');
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5547E8]" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight flex items-center space-x-2">
            <span>Hosted & Embedded Checkout</span>
            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-[#5547E8]/10 text-[#5547E8]">
              Ready
            </span>
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Customize branding, configure allowed providers, preview pages live, and manage customer payment sessions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewCreatedSession(null);
            setModalError(null);
            setIsCreateModalOpen(true);
          }}
          className="px-4 py-2 bg-[#5547E8] text-white text-xs font-bold rounded-xl shadow-sm hover:bg-[#483cd4] active:scale-[0.98] transition-all flex items-center space-x-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Generate Checkout Session</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center space-x-1 border-b border-gray-200 overflow-x-auto pb-px">
        <button
          type="button"
          onClick={() => setActiveTab('branding')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === 'branding'
              ? 'border-b-2 border-[#5547E8] text-[#5547E8] bg-white'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>Branding & Preview</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('providers')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === 'providers'
              ? 'border-b-2 border-[#5547E8] text-[#5547E8] bg-white'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Supported Providers</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === 'security'
              ? 'border-b-2 border-[#5547E8] text-[#5547E8] bg-white'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Security & Redirects</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === 'history'
              ? 'border-b-2 border-[#5547E8] text-[#5547E8] bg-white'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Session History ({sessions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('integration')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === 'integration'
              ? 'border-b-2 border-[#5547E8] text-[#5547E8] bg-white'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <Code className="w-4 h-4" />
          <span>Integration Guide</span>
        </button>
      </div>

      {/* --- TAB 1: BRANDING & LIVE PREVIEW --- */}
      {activeTab === 'branding' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Customization Form */}
          <div className="lg:col-span-6 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h2 className="text-sm font-bold text-gray-900">Customization Settings</h2>
              <span className="text-[11px] text-gray-400">Live preview reflects immediately</span>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Organization Display Name *
                </label>
                <input
                  type="text"
                  value={config.organizationName || ''}
                  onChange={(e) => setConfig({ ...config, organizationName: e.target.value })}
                  placeholder="e.g. Addis Ababa University or ABC University"
                  className="w-full px-3.5 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Logo Image URL (Optional)
                </label>
                <input
                  type="url"
                  value={config.logoUrl || ''}
                  onChange={(e) => setConfig({ ...config, logoUrl: e.target.value })}
                  placeholder="https://yourdomain.com/logo.png"
                  className="w-full px-3.5 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Provide an HTTPS link to your square PNG, JPG, or SVG logo.
                </p>
              </div>

              {/* Brand Color Picker */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Brand Color
                </label>
                <div className="flex items-center space-x-3">
                  <input
                    type="color"
                    value={config.brandColor || '#5547E8'}
                    onChange={(e) => setConfig({ ...config, brandColor: e.target.value })}
                    className="w-9 h-9 p-0.5 rounded-lg border border-gray-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={config.brandColor || '#5547E8'}
                    onChange={(e) => setConfig({ ...config, brandColor: e.target.value })}
                    className="w-28 px-3 py-1.5 text-xs font-mono bg-gray-50 border border-gray-200 rounded-lg uppercase"
                  />
                  <div className="flex items-center space-x-1.5">
                    {colorPresets.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setConfig({ ...config, brandColor: c })}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full border transition-transform ${
                          config.brandColor === c ? 'scale-110 ring-2 ring-gray-400' : 'hover:scale-105'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Checkout Description / Disclaimer
                </label>
                <textarea
                  value={config.description || ''}
                  onChange={(e) => setConfig({ ...config, description: e.target.value })}
                  rows={2}
                  placeholder="e.g. Official fee collection portal for student registrations and exams."
                  className="w-full px-3.5 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Support Email
                  </label>
                  <input
                    type="email"
                    value={config.supportEmail || ''}
                    onChange={(e) => setConfig({ ...config, supportEmail: e.target.value })}
                    placeholder="support@organization.edu.et"
                    className="w-full px-3.5 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Support Phone
                  </label>
                  <input
                    type="text"
                    value={config.supportPhone || ''}
                    onChange={(e) => setConfig({ ...config, supportPhone: e.target.value })}
                    placeholder="+251 111 234567"
                    className="w-full px-3.5 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 bg-[#5547E8] text-white text-xs font-bold rounded-xl shadow-sm hover:bg-[#483cd4] active:scale-[0.98] transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : saveSuccess ? (
                    <Check className="w-3.5 h-3.5 text-white" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{saveSuccess ? 'Changes Saved!' : isSaving ? 'Saving...' : 'Save Branding'}</span>
                </button>

                <p className="text-[11px] text-gray-400">
                  Note: Transaction amounts cannot be modified via frontend parameters.
                </p>
              </div>
            </form>
          </div>

          {/* Interactive Live Preview Mockup */}
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-gray-700 flex items-center space-x-1.5">
                <Eye className="w-4 h-4 text-[#5547E8]" />
                <span>Live Checkout Preview</span>
              </span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                Interactive Preview
              </span>
            </div>

            {/* Device Frame */}
            <div className="bg-gray-100 p-4 rounded-3xl border border-gray-300/80 shadow-inner">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden text-gray-900">
                {/* Brand bar */}
                <div
                  className="h-2 w-full transition-colors"
                  style={{ backgroundColor: config.brandColor || '#5547E8' }}
                />

                {/* Preview Header */}
                <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    {config.logoUrl ? (
                      <img
                        src={config.logoUrl}
                        alt="Preview Logo"
                        className="w-8 h-8 rounded-lg object-contain border p-0.5"
                      />
                    ) : (
                      <div
                        className="w-8 h-8 rounded-lg text-white font-bold flex items-center justify-center text-xs"
                        style={{ backgroundColor: config.brandColor || '#5547E8' }}
                      >
                        <Building2 className="w-4 h-4" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-bold text-gray-900 leading-tight">
                        {config.organizationName || 'ABC University'}
                      </p>
                      <p className="text-[10px] text-gray-400 flex items-center space-x-1">
                        <Lock className="w-2.5 h-2.5 text-emerald-600" />
                        <span>Secure Verification</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold text-gray-500">EasyPay</span>
                    <span className="text-[8px] text-gray-400 block">Verified Platform</span>
                  </div>
                </div>

                {/* Order Summary Strip */}
                <div className="px-5 py-2.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] text-gray-400">Course Registration</p>
                    <p className="text-xs font-mono font-semibold text-gray-700">Ref: EP-100293</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-gray-400 block">Amount</span>
                    <span
                      className="text-base font-black tracking-tight"
                      style={{ color: config.brandColor || '#5547E8' }}
                    >
                      2,000 ETB
                    </span>
                  </div>
                </div>

                {/* Mock Provider Selector Body */}
                <div className="p-4 space-y-3">
                  <p className="text-[11px] font-bold text-gray-800 uppercase tracking-wide">
                    Select Payment Provider
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    {(config.allowedProviders || ['CBE', 'BOA', 'TELEBIRR', 'DASHEN'])
                      .slice(0, 4)
                      .map((code) => (
                        <div
                          key={code}
                          className="p-2.5 rounded-xl border border-gray-200 bg-white flex items-center space-x-2 text-left"
                        >
                          <div className="w-6 h-6 rounded-md bg-gray-100 flex items-center justify-center text-gray-600 text-[10px] font-bold">
                            {code.slice(0, 2)}
                          </div>
                          <span className="text-xs font-bold text-gray-800">{code}</span>
                        </div>
                      ))}
                  </div>

                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/60 text-center space-y-2">
                    <div className="w-full py-2 rounded-xl text-white font-bold text-xs shadow-xs" style={{ backgroundColor: config.brandColor || '#5547E8' }}>
                      Verify Payment
                    </div>
                    <p className="text-[9px] text-gray-400">
                      Powered by EasyPay Multi-Tenant Bank Ledger Integrations
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 2: SUPPORTED PROVIDERS CONFIGURATION --- */}
      {activeTab === 'providers' && (
        <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Enabled Payment Providers</h2>
              <p className="text-xs text-gray-500">
                Choose which bank and mobile money providers customers can select on your checkout page.
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleSaveConfig()}
              disabled={isSaving}
              className="px-4 py-2 bg-[#5547E8] text-white text-xs font-bold rounded-xl shadow-sm hover:bg-[#483cd4] active:scale-[0.98] transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Providers</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {SUPPORTED_PROVIDERS.map((prov) => {
              const isEnabled = (config.allowedProviders || []).includes(prov.code);

              return (
                <div
                  key={prov.code}
                  onClick={() => handleToggleProvider(prov.code)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isEnabled
                      ? 'border-[#5547E8] bg-[#5547E8]/5 ring-1 ring-[#5547E8]'
                      : 'border-gray-200 bg-white hover:border-gray-300 opacity-60'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900">{prov.name}</span>
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center text-white text-[10px] font-bold ${
                          isEnabled ? 'bg-[#5547E8]' : 'bg-gray-200 text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                    </div>

                    <div className="flex items-center space-x-2 text-[10px]">
                      <span className="px-1.5 py-0.5 rounded bg-gray-100 font-bold uppercase text-gray-600">
                        {prov.code}
                      </span>
                      <span className="text-gray-400">•</span>
                      <span className="text-gray-500">
                        {prov.category === 'MOBILE_MONEY' ? 'Mobile Money' : 'Bank'}
                      </span>
                    </div>

                    <p className="text-[11px] text-gray-500 line-clamp-2 leading-relaxed">
                      {prov.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-gray-100/80 mt-2 flex items-center justify-between text-[10px]">
                    <span className="text-gray-400">Supported:</span>
                    <span className="font-semibold text-gray-700">
                      {prov.verificationMethods.join(', ')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* --- TAB 3: SECURITY & REDIRECT URLS --- */}
      {activeTab === 'security' && (
        <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Redirect & Open-Redirect Protection</h2>
              <p className="text-xs text-gray-500">
                Configure whitelisted domains and default return/cancel URLs to protect your customers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSaveConfig()}
              disabled={isSaving}
              className="px-4 py-2 bg-[#5547E8] text-white text-xs font-bold rounded-xl shadow-sm hover:bg-[#483cd4] active:scale-[0.98] transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Security Settings</span>
            </button>
          </div>

          <div className="space-y-4 max-w-2xl">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Allowed Return & Cancel URL Origins (Whitelist)
              </label>
              <textarea
                value={
                  Array.isArray(config.allowedReturnUrls)
                    ? config.allowedReturnUrls.join('\n')
                    : config.allowedReturnUrls || ''
                }
                onChange={(e) =>
                  setConfig({
                    ...config,
                    allowedReturnUrls: e.target.value.split('\n').filter((u) => u.trim().length > 0),
                  })
                }
                rows={3}
                placeholder="https://university.edu.et&#10;https://portal.university.edu.et"
                className="w-full px-3.5 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl font-mono focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Enter one authorized origin or URL per line. EasyPay blocks sessions attempting to redirect customers to unapproved external domains.
              </p>
            </div>

            <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-4 text-xs text-amber-900 space-y-1.5">
              <p className="font-bold flex items-center space-x-1.5">
                <AlertCircle className="w-4 h-4 text-amber-700" />
                <span>Security Notice: Browser Redirect vs. Webhook Verification</span>
              </p>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                The customer browser redirect to your return URL is provided for seamless user experience, but it is <strong>not cryptographic proof of payment</strong>. Your backend application must rely on signed HMAC-SHA256 webhooks or independent status retrieval via <code className="bg-amber-100 px-1 py-0.5 rounded font-mono">GET /api/v1/checkout/sessions/:id/status</code>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 4: CHECKOUT SESSION HISTORY --- */}
      {activeTab === 'history' && (
        <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Checkout Sessions</h2>
              <p className="text-xs text-gray-500">
                Track real customer payment attempts, verification statuses, and direct checkout links.
              </p>
            </div>

            <button
              type="button"
              onClick={loadData}
              className="p-2 text-gray-500 hover:text-gray-900 rounded-lg hover:bg-gray-100 transition-colors"
              title="Refresh sessions"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {sessions.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <div className="w-12 h-12 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto">
                <History className="w-6 h-6" />
              </div>
              <p className="text-xs font-semibold text-gray-700">No checkout sessions created yet</p>
              <p className="text-[11px] text-gray-400 max-w-sm mx-auto">
                Create a payment request and generate your first hosted checkout session to see it logged here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Session ID</th>
                    <th className="py-2.5 px-3">Order Ref</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Created</th>
                    <th className="py-2.5 px-3">Expires</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sessions.map((s) => {
                    const isVerified = s.status === 'VERIFIED';
                    const isPending = s.status === 'AWAITING_PAYMENT' || s.status === 'CREATED';
                    const isExpired = s.status === 'EXPIRED';

                    return (
                      <tr key={s.id} className="hover:bg-gray-50/60 transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-gray-900">{s.id}</td>
                        <td className="py-3 px-3 text-gray-700">{s.paymentRequest?.reference}</td>
                        <td className="py-3 px-3 font-bold text-gray-900">
                          {s.paymentRequest?.amount?.toLocaleString()} {s.paymentRequest?.currency || 'ETB'}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              isVerified
                                ? 'bg-emerald-100 text-emerald-800'
                                : isPending
                                ? 'bg-indigo-100 text-indigo-800'
                                : isExpired
                                ? 'bg-gray-100 text-gray-600'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-gray-500">
                          {new Date(s.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-3 text-gray-500">
                          {new Date(s.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(s.checkoutUrl, s.id)}
                              className="p-1.5 rounded-md hover:bg-gray-100 text-gray-500 hover:text-gray-900"
                              title="Copy checkout URL"
                            >
                              {copiedIndex === s.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <a
                              href={s.checkoutUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-md hover:bg-gray-100 text-[#5547E8]"
                              title="Open Checkout"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* --- TAB 5: INTEGRATION GUIDE & SNIPPETS --- */}
      {activeTab === 'integration' && (
        <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs space-y-6">
          <div className="pb-3 border-b border-gray-100">
            <h2 className="text-sm font-bold text-gray-900">Developer Integration Instructions</h2>
            <p className="text-xs text-gray-500">
              Integrate EasyPay Hosted Checkout or prepare for Embedded Checkout.
            </p>
          </div>

          <div className="space-y-6 max-w-3xl">
            {/* Method A: Hosted Checkout */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <span className="w-6 h-6 rounded-full bg-[#5547E8] text-white flex items-center justify-center text-xs font-bold">
                  A
                </span>
                <h3 className="text-sm font-bold text-gray-900">
                  Method A: Hosted Checkout (Primary)
                </h3>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed pl-8">
                Your backend creates a checkout session using your API key and redirects the customer to the returned checkout URL.
              </p>

              <div className="bg-gray-900 text-gray-100 rounded-xl p-4 font-mono text-xs overflow-x-auto space-y-3 ml-8">
                <p className="text-gray-400 text-[11px]">// 1. Create Checkout Session (Backend)</p>
                <pre>{`curl -X POST https://api.easypay.et/api/v1/checkout/sessions \\
  -H "x-api-key: ep_live_your_merchant_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "paymentRequestId": "EP-100293",
    "returnUrl": "https://university.edu.et/payment/result",
    "cancelUrl": "https://university.edu.et/payment/cancel"
  }'`}</pre>

                <p className="text-gray-400 text-[11px] pt-2">// 2. Redirect Customer (Frontend)</p>
                <pre>{`// Response returns: { "checkoutUrl": "https://checkout.easypay.et/pay/ECS-100293" }
window.location.href = response.checkoutUrl;`}</pre>
              </div>
            </div>

            {/* Method B: Embedded Checkout */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">
                  B
                </span>
                <h3 className="text-sm font-bold text-gray-900">
                  Method B: Embedded Checkout (Future / Iframe Ready)
                </h3>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed pl-8">
                Embed the EasyPay checkout directly inside your application with postMessage event communication.
              </p>

              <div className="bg-gray-900 text-gray-100 rounded-xl p-4 font-mono text-xs overflow-x-auto space-y-3 ml-8">
                <p className="text-gray-400 text-[11px]">&lt;!-- Embed in Modal or Page Container --&gt;</p>
                <pre>{`<iframe
  src="https://checkout.easypay.et/pay/ECS-100293"
  style="width: 100%; height: 600px; border: none; border-radius: 16px;"
></iframe>

<script>
window.addEventListener('message', (event) => {
  if (event.data?.type === 'EASYPAY_CHECKOUT_EVENT') {
    if (event.data.status === 'VERIFIED') {
      console.log('Payment verified successfully!', event.data);
      window.location.href = event.data.returnUrl;
    }
  }
});
</script>`}</pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL: CREATE TEST CHECKOUT SESSION --- */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-gray-200 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold text-gray-900">Generate Test Checkout Session</h3>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {newCreatedSession ? (
              <div className="space-y-4 text-center py-2">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" />
                </div>
                <h4 className="text-base font-bold text-gray-900">Checkout Session Created!</h4>
                <div className="p-3 bg-gray-50 rounded-xl text-left font-mono text-xs space-y-1.5 border">
                  <p><span className="text-gray-400">ID:</span> {newCreatedSession.checkoutSessionId}</p>
                  <p><span className="text-gray-400">Status:</span> {newCreatedSession.status}</p>
                  <p className="truncate"><span className="text-gray-400">URL:</span> {newCreatedSession.checkoutUrl}</p>
                </div>

                <div className="flex items-center space-x-2 pt-2">
                  <a
                    href={newCreatedSession.checkoutUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2.5 bg-[#5547E8] text-white font-bold text-xs rounded-xl shadow-xs hover:bg-[#483cd4] flex items-center justify-center space-x-1.5"
                  >
                    <span>Open Live Checkout</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="px-4 py-2.5 border rounded-xl text-xs font-semibold hover:bg-gray-50"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateTestSession} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Select Payment Request
                  </label>
                  {paymentRequests.length > 0 ? (
                    <select
                      value={selectedPrId}
                      onChange={(e) => setSelectedPrId(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white"
                    >
                      {paymentRequests.map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          {pr.reference} - {Number(pr.amount).toLocaleString()} {pr.currency} ({pr.status})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-xs text-gray-500 italic p-2 bg-gray-50 rounded-lg">
                      No payment requests yet. EasyPay will automatically create a sample EP-100293 request for you!
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Return URL
                  </label>
                  <input
                    type="url"
                    value={modalReturnUrl}
                    onChange={(e) => setModalReturnUrl(e.target.value)}
                    placeholder="https://university.edu.et/payment/result"
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Cancel URL
                  </label>
                  <input
                    type="url"
                    value={modalCancelUrl}
                    onChange={(e) => setModalCancelUrl(e.target.value)}
                    placeholder="https://university.edu.et/payment/cancel"
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white"
                  />
                </div>

                {modalError && (
                  <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-200">
                    {modalError}
                  </p>
                )}

                <div className="pt-2 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="px-4 py-2 border rounded-xl text-xs font-semibold hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#5547E8] text-white text-xs font-bold rounded-xl shadow-xs hover:bg-[#483cd4]"
                  >
                    Generate Checkout URL
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
