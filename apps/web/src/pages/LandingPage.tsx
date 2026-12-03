import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Zap,
  Building2,
  Globe,
  Lock,
  Code2,
  Receipt,
  FileCheck,
  Search,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  CreditCard,
} from 'lucide-react';
import { SUPPORTED_PROVIDERS } from '@easypay/shared';

export const LandingPage: React.FC = () => {
  const [demoRef, setDemoRef] = useState('FT24089A123');
  const [demoBank, setDemoBank] = useState('CBE');
  const [demoStatus, setDemoStatus] = useState<null | {
    status: string;
    amount: number;
    account: string;
    timestamp: string;
  }>(null);
  const [loading, setLoading] = useState(false);

  const handleSimulateVerification = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setDemoStatus({
        status: 'VERIFIED',
        amount: 2000.0,
        account: '1000123456789 (Addis Ababa University)',
        timestamp: new Date().toISOString(),
      });
      setLoading(false);
    }, 600);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#171717] font-sans antialiased selection:bg-[#5547E8]/10 selection:text-[#5547E8]">
      {/* Navigation */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#5547E8] flex items-center justify-center text-white shadow-md shadow-[#5547E8]/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-[#171717]">EasyPay</span>
              <span className="ml-1 text-[10px] font-semibold tracking-wider text-[#5547E8] uppercase bg-[#5547E8]/10 px-1.5 py-0.5 rounded">
                PVaaS
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center space-x-8 text-sm font-medium text-gray-600">
            <a href="#how-it-works" className="hover:text-[#5547E8] transition-colors">
              How it works
            </a>
            <a href="#methods" className="hover:text-[#5547E8] transition-colors">
              Verification Methods
            </a>
            <a href="#providers" className="hover:text-[#5547E8] transition-colors">
              Supported Banks
            </a>
            <a href="#developers" className="hover:text-[#5547E8] transition-colors">
              API
            </a>
            <a href="#pricing" className="hover:text-[#5547E8] transition-colors">
              Pricing
            </a>
          </nav>

          <div className="flex items-center space-x-3">
            <Link
              to="/login"
              className="text-sm font-medium text-gray-700 hover:text-[#5547E8] px-3 py-2 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="text-sm font-medium text-white bg-[#5547E8] hover:bg-[#4335cf] px-4 py-2 rounded-lg shadow-sm transition-all shadow-[#5547E8]/20 hover:shadow-md"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-20 pb-24 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center space-x-2 bg-[#5547E8]/10 text-[#5547E8] text-xs font-semibold px-3 py-1.5 rounded-full">
                <span className="w-2 h-2 rounded-full bg-[#5547E8] animate-pulse"></span>
                <span>Payment Verification as a Service (PVaaS)</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#171717] leading-[1.15]">
                One integration.{' '}
                <span className="text-[#5547E8]">Multiple Ethiopian banks.</span>{' '}
                Automated payment verification.
              </h1>

              <p className="text-lg text-gray-600 max-w-2xl leading-relaxed">
                Empower your website, university portal, or enterprise software to automatically verify
                customer bank transfers and mobile payments across CBE, Bank of Abyssinia, Telebirr,
                Dashen, Awash, Wegagen, and M-Pesa.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center space-y-3 sm:space-y-0 sm:space-x-4">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl text-base font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] shadow-lg shadow-[#5547E8]/25 transition-all"
                >
                  Create Merchant Account
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl text-base font-semibold text-gray-700 bg-white border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-all shadow-sm"
                >
                  See Architecture
                </a>
              </div>

              <div className="pt-6 border-t border-gray-200/60 grid grid-cols-3 gap-6 text-gray-600">
                <div>
                  <p className="text-2xl font-bold text-[#171717]">9+</p>
                  <p className="text-xs text-gray-500 font-medium">Supported Providers</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-[#171717]">100%</p>
                  <p className="text-xs text-gray-500 font-medium">Bank-Query Grounded</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-[#171717]">&lt; 1.2s</p>
                  <p className="text-xs text-gray-500 font-medium">Avg Verification Time</p>
                </div>
              </div>
            </div>

            {/* Interactive Live Demo Card */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl shadow-xl shadow-gray-200/50 border border-gray-200/80 p-6 sm:p-8">
                <div className="flex items-center justify-between pb-5 border-b border-gray-100">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 rounded-full bg-red-400"></div>
                    <div className="w-3 h-3 rounded-full bg-amber-400"></div>
                    <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
                    <span className="text-xs font-mono text-gray-400 ml-2">verification.engine.et</span>
                  </div>
                  <span className="text-xs font-semibold text-[#16A34A] bg-[#16A34A]/10 px-2 py-0.5 rounded-full flex items-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] mr-1.5"></span>
                    Live Verification Engine
                  </span>
                </div>

                <form onSubmit={handleSimulateVerification} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                      Target Financial Institution
                    </label>
                    <select
                      value={demoBank}
                      onChange={(e) => setDemoBank(e.target.value)}
                      className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                    >
                      <option value="CBE">Commercial Bank of Ethiopia (CBE)</option>
                      <option value="BOA">Bank of Abyssinia (BOA)</option>
                      <option value="DASHEN">Dashen Bank (Amole)</option>
                      <option value="AWASH">Awash Bank</option>
                      <option value="TELEBIRR">Telebirr (Ethio Telecom)</option>
                      <option value="WEGAGEN">Wegagen Bank</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                      Transaction Reference / Receipt Link
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={demoRef}
                        onChange={(e) => setDemoRef(e.target.value)}
                        placeholder="e.g. FT24089A123 or receipt link"
                        className="w-full text-sm font-mono rounded-lg border border-gray-200 pl-3.5 pr-10 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                        required
                      />
                      <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-3" />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full text-sm font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] py-2.5 rounded-lg transition-colors flex items-center justify-center space-x-2 disabled:opacity-60 shadow-sm"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>Querying Bank Endpoint...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        <span>Simulate Automated Verification</span>
                      </>
                    )}
                  </button>
                </form>

                {demoStatus && (
                  <div className="mt-5 p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80 animate-in fade-in duration-300">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center">
                        <CheckCircle2 className="w-4 h-4 mr-1 text-[#16A34A]" />
                        Transaction Verified
                      </span>
                      <span className="text-xs font-mono font-semibold text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                        CONFIDENCE: 1.0
                      </span>
                    </div>
                    <div className="mt-3 text-xs space-y-1.5 text-gray-700">
                      <div className="flex justify-between">
                        <span className="text-gray-500">Verified Amount:</span>
                        <span className="font-semibold text-gray-900">{demoStatus.amount} ETB</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Receiving Account:</span>
                        <span className="font-semibold text-gray-900 truncate max-w-[200px]">
                          {demoStatus.account}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Verification Source:</span>
                        <span className="font-mono text-emerald-700">Direct Bank Endpoint</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Uniqueness:</span>
                        <span className="font-semibold text-emerald-800">Unique (First Time Used)</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it Works / Core Architecture */}
      <section id="how-it-works" className="py-20 bg-white border-y border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <span className="text-xs font-bold text-[#5547E8] uppercase tracking-wider bg-[#5547E8]/10 px-3 py-1 rounded-full">
              Automated Flow
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#171717]">
              The Core Verification Architecture
            </h2>
            <p className="text-gray-600 text-base">
              EasyPay operates as verification infrastructure between your software and Ethiopian financial institutions.
            </p>
          </div>

          <div className="mt-16 grid md:grid-cols-4 gap-8">
            <div className="bg-[#F8F9FC] rounded-2xl p-6 border border-gray-200/70 relative">
              <div className="w-10 h-10 rounded-xl bg-[#5547E8] text-white flex items-center justify-center font-bold text-lg mb-4">
                1
              </div>
              <h3 className="font-bold text-gray-900 text-lg mb-2">Customer Purchases</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Customer places an order or tuition fee on your system and receives your designated bank account or till number.
              </p>
            </div>

            <div className="bg-[#F8F9FC] rounded-2xl p-6 border border-gray-200/70 relative">
              <div className="w-10 h-10 rounded-xl bg-[#5547E8] text-white flex items-center justify-center font-bold text-lg mb-4">
                2
              </div>
              <h3 className="font-bold text-gray-900 text-lg mb-2">Customer Pays</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                The customer transfers money via CBE, BOA, Telebirr, or their preferred app, and submits the transaction reference or receipt.
              </p>
            </div>

            <div className="bg-[#F8F9FC] rounded-2xl p-6 border border-gray-200/70 relative">
              <div className="w-10 h-10 rounded-xl bg-[#5547E8] text-white flex items-center justify-center font-bold text-lg mb-4">
                3
              </div>
              <h3 className="font-bold text-gray-900 text-lg mb-2">EasyPay Queries Bank</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                EasyPay queries the bank's receipt endpoint, retrieves real transaction data, checks uniqueness, and matches the expected amount and account.
              </p>
            </div>

            <div className="bg-[#F8F9FC] rounded-2xl p-6 border border-gray-200/70 relative">
              <div className="w-10 h-10 rounded-xl bg-[#16A34A] text-white flex items-center justify-center font-bold text-lg mb-4">
                4
              </div>
              <h3 className="font-bold text-gray-900 text-lg mb-2">Webhook Delivered</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                An authenticated webhook (<code className="text-xs bg-gray-200 px-1 py-0.5 rounded">payment.verified</code>) is sent to your server to fulfill the order.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Verification Evidence Methods */}
      <section id="methods" className="py-20 bg-[#F8F9FC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <span className="text-xs font-bold text-[#5547E8] uppercase tracking-wider bg-[#5547E8]/10 px-3 py-1 rounded-full">
              Flexible Evidence
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#171717]">
              Three Evidence Submission Methods
            </h2>
            <p className="text-gray-600 text-base">
              Accept whatever payment evidence your customer provides, while maintaining strict bank-verified trust.
            </p>
          </div>

          <div className="mt-14 grid md:grid-cols-3 gap-8">
            <div className="bg-white p-8 rounded-2xl border border-gray-200/80 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-[#5547E8]/10 text-[#5547E8] flex items-center justify-center mb-5">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">1. Transaction Reference</h3>
              <p className="text-sm text-gray-600 leading-relaxed mb-4">
                The customer enters their transaction reference (such as CBE <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-800 font-mono">FT...</code> or Telebirr <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-800 font-mono">RA...</code>).
              </p>
              <ul className="text-xs space-y-2 text-gray-600 font-medium">
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Fast single-input checkout</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Query directly to bank server</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Global transaction deduplication</li>
              </ul>
            </div>

            <div className="bg-white p-8 rounded-2xl border border-gray-200/80 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-5">
                <ExternalLink className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">2. Receipt Share Link</h3>
              <p className="text-sm text-gray-600 leading-relaxed mb-4">
                The customer pastes their official bank receipt link (e.g. <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-800 font-mono">mbreciept.cbe.com.et</code> or Awash Pay).
              </p>
              <ul className="text-xs space-y-2 text-gray-600 font-medium">
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Automatic identifier extraction</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> SSRF-protected safe fetching</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Whitelisted bank domains only</li>
              </ul>
            </div>

            <div className="bg-white p-8 rounded-2xl border border-gray-200/80 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-5">
                <Receipt className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">3. Uploaded Receipt Image</h3>
              <p className="text-sm text-gray-600 leading-relaxed mb-4">
                Customer uploads a screenshot. Built-in OCR extracts reference candidate, and EasyPay queries the bank for genuine validation.
              </p>
              <ul className="text-xs space-y-2 text-gray-600 font-medium">
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> OCR extracts candidate reference</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Image is NEVER treated as proof alone</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Bank endpoint is always queried</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Providers Grid */}
      <section id="providers" className="py-20 bg-white border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <span className="text-xs font-bold text-[#5547E8] uppercase tracking-wider bg-[#5547E8]/10 px-3 py-1 rounded-full">
              National Coverage
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#171717]">
              Supported Banks & Mobile Money
            </h2>
            <p className="text-gray-600 text-base">
              Connect all your receiving accounts under one dashboard and unified API.
            </p>
          </div>

          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {SUPPORTED_PROVIDERS.map((provider) => (
              <div
                key={provider.code}
                className="bg-[#F8F9FC] border border-gray-200/80 rounded-xl p-5 hover:border-[#5547E8]/40 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-lg bg-white border border-gray-200 flex items-center justify-center font-bold text-sm text-[#5547E8] shadow-sm">
                      {provider.code.slice(0, 3)}
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900 text-sm">{provider.name}</h4>
                      <span className="text-[11px] text-gray-500">{provider.category}</span>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      provider.status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-800'
                        : provider.status === 'GEO_RESTRICTED'
                        ? 'bg-amber-100 text-amber-800'
                        : provider.status === 'BETA'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {provider.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="mt-3 text-xs text-gray-600 leading-relaxed">
                  {provider.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Developer Experience / Code Snippet */}
      <section id="developers" className="py-20 bg-[#171717] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <span className="text-xs font-bold text-[#5547E8] bg-[#5547E8]/20 px-3 py-1 rounded-full uppercase tracking-wider">
                Developer-First Architecture
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
                Integrate in 10 minutes with clean REST APIs
              </h2>
              <p className="text-gray-400 text-base leading-relaxed">
                Create a payment request from your backend, submit customer evidence, and listen for HMAC-SHA256 authenticated webhooks.
              </p>
              <div className="space-y-3 text-sm text-gray-300">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  <span>Interactive OpenAPI / Swagger documentation (`/api-docs`)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  <span>Test API keys and isolated sandbox verification environment</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  <span>Idempotency keys on verification submissions</span>
                </div>
              </div>
              <div className="pt-2">
                <Link
                  to="/docs"
                  className="inline-flex items-center text-sm font-semibold text-[#5547E8] hover:text-[#7669f5] transition-colors"
                >
                  Explore Developer Documentation
                  <ArrowRight className="ml-1.5 w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-[#242424] rounded-2xl p-6 border border-gray-800 shadow-2xl font-mono text-xs">
                <div className="flex items-center justify-between pb-4 border-b border-gray-800 text-gray-400">
                  <span className="text-gray-300 font-semibold">Step 2: Submit Verification</span>
                  <span>Node.js / Express</span>
                </div>
                <pre className="mt-4 text-gray-300 overflow-x-auto leading-relaxed">
{`// 1. Submit customer payment evidence to EasyPay
const response = await fetch('https://api.easypay.et/api/v1/payment-verifications', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': process.env.EASYPAY_API_KEY,
  },
  body: JSON.stringify({
    paymentRequestId: 'EP-100293',
    provider: 'CBE',
    evidenceType: 'TRANSACTION_REFERENCE',
    transactionReference: 'FT263270ABC',
  }),
});

const result = await response.json();

if (result.data.status === 'VERIFIED') {
  // 2. Mark order or student registration complete!
  await completeOrder(result.data.externalId);
}`}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <span className="text-xs font-bold text-[#5547E8] uppercase tracking-wider bg-[#5547E8]/10 px-3 py-1 rounded-full">
              Transparent Pricing
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#171717]">
              Simple, Predictable Plans
            </h2>
            <p className="text-gray-600 text-base">
              Scale from startup to national universities and multi-branch enterprises.
            </p>
          </div>

          <div className="mt-14 grid md:grid-cols-3 gap-8">
            <div className="border border-gray-200 rounded-2xl p-8 bg-[#F8F9FC]">
              <h3 className="font-bold text-gray-900 text-xl">Starter</h3>
              <p className="text-sm text-gray-500 mt-1">For small business and testing</p>
              <div className="mt-6 flex items-baseline">
                <span className="text-4xl font-extrabold text-gray-900">0</span>
                <span className="text-sm font-semibold text-gray-500 ml-1.5">ETB / month</span>
              </div>
              <ul className="mt-6 space-y-3 text-xs text-gray-600 font-medium">
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Up to 100 verifications / mo</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Test & Live API credentials</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Basic webhooks & dashboard</li>
              </ul>
              <Link
                to="/register"
                className="mt-8 block text-center w-full py-2.5 rounded-lg border border-gray-300 font-semibold text-sm text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Start Free
              </Link>
            </div>

            <div className="border-2 border-[#5547E8] rounded-2xl p-8 bg-white shadow-xl relative">
              <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#5547E8] text-white text-[11px] font-bold px-3 py-0.5 rounded-full uppercase tracking-wider">
                Most Popular
              </span>
              <h3 className="font-bold text-gray-900 text-xl">Professional</h3>
              <p className="text-sm text-gray-500 mt-1">For universities, colleges, and e-commerce</p>
              <div className="mt-6 flex items-baseline">
                <span className="text-4xl font-extrabold text-[#171717]">1,500</span>
                <span className="text-sm font-semibold text-gray-500 ml-1.5">ETB / month</span>
              </div>
              <ul className="mt-6 space-y-3 text-xs text-gray-600 font-medium">
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Up to 5,000 verifications / mo</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> All 9 Ethiopian bank adapters</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> OCR receipt screenshot extraction</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Priority webhook dispatch & retries</li>
              </ul>
              <Link
                to="/register"
                className="mt-8 block text-center w-full py-2.5 rounded-lg bg-[#5547E8] hover:bg-[#4335cf] font-semibold text-sm text-white shadow-md shadow-[#5547E8]/20 transition-all"
              >
                Get Started
              </Link>
            </div>

            <div className="border border-gray-200 rounded-2xl p-8 bg-[#F8F9FC]">
              <h3 className="font-bold text-gray-900 text-xl">Enterprise</h3>
              <p className="text-sm text-gray-500 mt-1">For national institutions and airlines</p>
              <div className="mt-6 flex items-baseline">
                <span className="text-4xl font-extrabold text-gray-900">Custom</span>
              </div>
              <ul className="mt-6 space-y-3 text-xs text-gray-600 font-medium">
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Unlimited verification volume</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Dedicated throughput & SLA</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> Custom private banking integrations</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-[#16A34A]" /> 24/7 technical architect support</li>
              </ul>
              <Link
                to="/register"
                className="mt-8 block text-center w-full py-2.5 rounded-lg border border-gray-300 font-semibold text-sm text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Contact Sales
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-12 border-t border-gray-800 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-[#5547E8] flex items-center justify-center text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="text-base font-bold text-white">EasyPay PVaaS</span>
          </div>
          <p>© {new Date().getFullYear()} EasyPay Technologies PLC. Payment Verification Infrastructure for Ethiopia.</p>
          <div className="flex items-center space-x-6">
            <Link to="/docs" className="hover:text-white transition-colors">API Docs</Link>
            <Link to="/login" className="hover:text-white transition-colors">Merchant Portal</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
