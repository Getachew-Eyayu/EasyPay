import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  FlaskConical,
  Play,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Check,
  RefreshCw,
  Code,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { SUPPORTED_PROVIDERS } from '@easypay/shared';

export const SandboxPage: React.FC = () => {
  const [provider, setProvider] = useState('CBE');
  const [amount, setAmount] = useState('2000');
  const [customReference, setCustomReference] = useState('MOCK-CBE-98214');
  const [evidenceType, setEvidenceType] = useState('TRANSACTION_REFERENCE');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any | null>(null);

  const handleTestVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setResult(null);
    try {
      const res: any = await api.sandbox.testVerify({
        provider,
        amount: parseFloat(amount),
        customReference: customReference || undefined,
        evidenceType,
      });
      setResult(res);
    } catch (err: any) {
      alert(err.message || 'Sandbox verification failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="inline-flex items-center space-x-2 bg-amber-100 text-amber-800 text-xs font-semibold px-2.5 py-1 rounded-full mb-2">
          <FlaskConical className="w-3.5 h-3.5" />
          <span>Sandbox Environment</span>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Payment Verification Sandbox</h1>
        <p className="text-sm text-gray-500 mt-1">
          Test end-to-end payment verification logic without querying live production bank accounts.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Left: Test Configuration Form */}
        <div className="lg:col-span-6 bg-white p-6 sm:p-8 rounded-2xl border border-gray-200/80 shadow-sm">
          <h2 className="text-base font-bold text-gray-900 mb-4">Simulate Verification Request</h2>

          <form onSubmit={handleTestVerify} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Target Payment Provider
              </label>
              <select
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value);
                  setCustomReference(`MOCK-${e.target.value}-${Math.floor(10000 + Math.random() * 90000)}`);
                }}
                className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
              >
                {SUPPORTED_PROVIDERS.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Expected Payment Amount (ETB)
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="1"
                step="0.01"
                className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Simulated Transaction Reference
              </label>
              <input
                type="text"
                value={customReference}
                onChange={(e) => setCustomReference(e.target.value)}
                placeholder="e.g. MOCK-CBE-98214"
                className="w-full text-sm font-mono rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
              <p className="text-[11px] text-gray-400 mt-1">
                References prefixed with <code className="text-gray-600 font-mono">MOCK-</code> trigger safe sandbox responses.
              </p>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] disabled:opacity-60 transition-all flex items-center justify-center space-x-2 shadow-sm"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Executing Verification...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  <span>Execute Sandbox Verification</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right: Simulation Output & Rule Breakdown */}
        <div className="lg:col-span-6 bg-white p-6 sm:p-8 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <h2 className="text-base font-bold text-gray-900">Sandbox Verification Telemetry</h2>
              {result && (
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full uppercase ${
                    result.verificationResult?.status === 'VERIFIED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {result.verificationResult?.status}
                </span>
              )}
            </div>

            {result ? (
              <div className="mt-5 space-y-4 text-xs">
                <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-200 text-emerald-900 space-y-1">
                  <p className="font-bold flex items-center">
                    <CheckCircle2 className="w-4 h-4 mr-1.5 text-[#16A34A]" />
                    Matching Engine Execution Passed
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    Confidence: {result.verificationResult?.ruleResults?.confidenceScore ?? 1.0} | Decision: {result.verificationResult?.ruleResults?.decision ?? 'APPROVED'}
                  </p>
                </div>

                <div className="space-y-2 text-gray-700">
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-500">Test Payment Request:</span>
                    <span className="font-mono font-semibold">{result.testPaymentRequest?.externalId}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-500">Verified Reference:</span>
                    <span className="font-mono font-semibold">{result.simulatedReference}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-500">Verified Amount:</span>
                    <span className="font-bold text-gray-900">{result.testPaymentRequest?.amount} ETB</span>
                  </div>
                </div>

                <div>
                  <span className="font-semibold text-gray-700 block mb-1">Webhook Dispatch Simulation:</span>
                  <pre className="p-3 bg-gray-900 text-emerald-400 font-mono text-[11px] rounded-xl overflow-x-auto">
{JSON.stringify(
  {
    event: 'payment.verified',
    paymentId: result.testPaymentRequest?.id,
    externalId: result.testPaymentRequest?.externalId,
    amount: result.testPaymentRequest?.amount,
    currency: 'ETB',
    provider,
    transactionReference: result.simulatedReference,
    status: 'VERIFIED',
    verifiedAt: new Date().toISOString(),
  },
  null,
  2
)}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="py-24 text-center text-gray-400">
                <FlaskConical className="w-10 h-10 mx-auto text-gray-300 mb-2" />
                <p className="text-sm font-semibold text-gray-600">Sandbox Ready</p>
                <p className="text-xs text-gray-400 mt-1">
                  Configure test parameters on the left and run verification to inspect matching engine rules.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
