import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  ShieldCheck,
  Search,
  Upload,
  Link as LinkIcon,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  CreditCard,
  Building2,
  Zap,
} from 'lucide-react';
import { SUPPORTED_PROVIDERS, parsePastedReceiptMessage } from '@easypay/shared';

export const VerifyPaymentPage: React.FC = () => {
  const [paymentRequests, setPaymentRequests] = useState<any[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState('');
  const [selectedProvider, setSelectedProvider] = useState('CBE');
  const [evidenceType, setEvidenceType] = useState<'TRANSACTION_REFERENCE' | 'RECEIPT_URL' | 'RECEIPT_UPLOAD'>('TRANSACTION_REFERENCE');
  const [referenceValue, setReferenceValue] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewQueue, setReviewQueue] = useState<any[]>([]);
  const [reviewLoadingId, setReviewLoadingId] = useState<string | null>(null);

  const loadPendingAndReviews = () => {
    api.paymentRequests.list({ status: 'PENDING' }).then((res: any) => {
      if (res?.items) {
        setPaymentRequests(res.items);
        if (res.items.length > 0 && !selectedRequestId) {
          setSelectedRequestId(res.items[0].id);
        }
      }
    }).catch(console.error);

    api.verifications.list({ status: 'REVIEW_REQUIRED', limit: 20 }).then((res: any) => {
      const items = res?.items || res || [];
      setReviewQueue(Array.isArray(items) ? items : []);
    }).catch(console.error);
  };

  useEffect(() => {
    loadPendingAndReviews();
  }, []);

  const handleResolveReview = async (id: string, action: 'APPROVE' | 'REJECT') => {
    try {
      setReviewLoadingId(id);
      if (action === 'APPROVE') {
        await api.verifications.approve(id, { notes: 'Approved via Merchant Verify Console' });
      } else {
        await api.verifications.reject(id, { notes: 'Rejected via Merchant Verify Console' });
      }
      loadPendingAndReviews();
    } catch (err: any) {
      setError(err.message || `Failed to ${action.toLowerCase()} verification.`);
    } finally {
      setReviewLoadingId(null);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setVerificationResult(null);

    try {
      let res;
      if (evidenceType === 'RECEIPT_UPLOAD') {
        if (!receiptFile) {
          throw new Error('Please select a receipt image or PDF file to upload.');
        }
        const formData = new FormData();
        formData.append('paymentRequestId', selectedRequestId);
        formData.append('provider', selectedProvider);
        formData.append('evidenceType', 'RECEIPT_UPLOAD');
        if (payerPhone.trim()) {
          formData.append('payerPhone', payerPhone.trim());
        }
        formData.append('receiptImage', receiptFile);
        res = await api.verifications.submit(formData);
      } else {
        const rawVal = evidenceType === 'TRANSACTION_REFERENCE' ? referenceValue : receiptUrl;
        const parsed = parsePastedReceiptMessage(rawVal);
        const resolvedType = parsed.extractedUrl ? 'RECEIPT_URL' : evidenceType;
        const targetProvider = parsed.detectedProvider || selectedProvider;
        if (parsed.detectedProvider && parsed.detectedProvider !== selectedProvider) {
          setSelectedProvider(parsed.detectedProvider);
        }
        res = await api.verifications.submit({
          paymentRequestId: selectedRequestId,
          provider: targetProvider,
          evidenceType: resolvedType,
          transactionReference: resolvedType === 'TRANSACTION_REFERENCE' ? parsed.recommendedValue : undefined,
          receiptUrl: resolvedType === 'RECEIPT_URL' ? parsed.recommendedValue : undefined,
          payerPhone: payerPhone.trim() || undefined,
        });
      }

      setVerificationResult(res);
      loadPendingAndReviews();
    } catch (err: any) {
      setError(err.message || 'Verification query failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Verify Payment Evidence</h1>
        <p className="text-sm text-gray-500 mt-1">
          Submit customer transaction references, receipt-sharing links, or uploaded screenshots for automated bank validation.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 sm:p-8">
        <form onSubmit={handleVerify} className="space-y-6">
          {/* Target Payment Request */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
              Select Payment Request
            </label>
            {paymentRequests.length > 0 ? (
              <select
                value={selectedRequestId}
                onChange={(e) => setSelectedRequestId(e.target.value)}
                className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              >
                {paymentRequests.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.reference} — {pr.amount} {pr.currency} ({pr.customerReference || 'No customer ref'})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={selectedRequestId}
                onChange={(e) => setSelectedRequestId(e.target.value)}
                placeholder="Enter Payment Request UUID"
                className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
            )}
          </div>

          {/* Provider Selection */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
              Payment Provider / Bank
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {SUPPORTED_PROVIDERS.map((prov) => (
                <button
                  type="button"
                  key={prov.code}
                  onClick={() => setSelectedProvider(prov.code)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    selectedProvider === prov.code
                      ? 'border-[#5547E8] bg-[#5547E8]/5 ring-1 ring-[#5547E8]'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <p className="text-xs font-bold text-gray-900">{prov.code}</p>
                  <p className="text-[11px] text-gray-500 truncate mt-0.5">{prov.name}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Evidence Type Tabs */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
              Evidence Submission Method
            </label>
            <div className="flex border border-gray-200 rounded-lg p-1 bg-gray-50 space-x-1">
              <button
                type="button"
                onClick={() => setEvidenceType('TRANSACTION_REFERENCE')}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all flex items-center justify-center space-x-1.5 ${
                  evidenceType === 'TRANSACTION_REFERENCE'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Reference Number</span>
              </button>
              <button
                type="button"
                onClick={() => setEvidenceType('RECEIPT_URL')}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all flex items-center justify-center space-x-1.5 ${
                  evidenceType === 'RECEIPT_URL'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span>Receipt Link / SMS</span>
              </button>
              <button
                type="button"
                onClick={() => setEvidenceType('RECEIPT_UPLOAD')}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all flex items-center justify-center space-x-1.5 ${
                  evidenceType === 'RECEIPT_UPLOAD'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Screenshot / OCR</span>
              </button>
            </div>
          </div>

          {/* Evidence Input Fields */}
          {evidenceType === 'TRANSACTION_REFERENCE' && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Bank Transaction Reference
              </label>
              <input
                type="text"
                value={referenceValue}
                onChange={(e) => setReferenceValue(e.target.value)}
                placeholder="e.g. FT24089A123 or RA26052ABC (Use MOCK-... for simulated test)"
                className="w-full text-sm font-mono rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                required
              />
            </div>
          )}

          {evidenceType === 'RECEIPT_URL' && (() => {
            const parsedPreview = parsePastedReceiptMessage(receiptUrl);
            return (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Official Bank Receipt URL or Copied SMS Message
                </label>
                <textarea
                  rows={3}
                  value={receiptUrl}
                  onChange={(e) => setReceiptUrl(e.target.value)}
                  placeholder="Paste a bank confirmation SMS or receipt URL (e.g. https://mbreciept.cbe.com.et/fHCx123)"
                  className="w-full text-sm font-mono rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                  required
                />
                {receiptUrl.trim() && (parsedPreview.extractedUrl || parsedPreview.extractedReference) && (
                  <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 flex items-start space-x-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-semibold">
                        {parsedPreview.extractedUrl ? 'Extracted receipt link' : 'Extracted reference'}
                        {parsedPreview.detectedProvider ? ` (${parsedPreview.detectedProvider})` : ''}:
                      </span>{' '}
                      <span className="font-mono break-all">
                        {parsedPreview.extractedUrl || parsedPreview.extractedReference}
                      </span>
                    </div>
                  </div>
                )}
                <p className="text-[11px] text-gray-400">
                  SSRF-protected: EasyPay automatically extracts the link from pasted SMS messages and only fetches sanctioned bank receipt origins.
                </p>
              </div>
            );
          })()}

          {evidenceType === 'RECEIPT_UPLOAD' && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Upload Receipt Screenshot
              </label>
              <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center hover:border-[#5547E8]/40 transition-colors bg-gray-50/50">
                <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                  className="text-xs text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#5547E8] file:text-white hover:file:bg-[#4335cf]"
                  required
                />
                <p className="text-[11px] text-gray-400 mt-2">
                  OCR extracts candidate reference, then independently queries the bank endpoint.
                </p>
              </div>
            </div>
          )}

          {selectedProvider === 'CBEBIRR' && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                CBE Birr Payer Phone Number (Required for TID without full URL)
              </label>
              <input
                type="text"
                value={payerPhone}
                onChange={(e) => setPayerPhone(e.target.value)}
                placeholder="e.g. 251911223344 or 0911223344"
                className="w-full text-sm font-mono rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] disabled:opacity-60 transition-all flex items-center justify-center space-x-2 shadow-md shadow-[#5547E8]/20"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                <span>Executing Automated Bank Verification...</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                <span>Verify Payment Now</span>
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="mt-6 p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium flex items-center">
            <XCircle className="w-4 h-4 mr-2 text-red-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Verification Breakdown Result */}
        {verificationResult && (
          <div className="mt-8 pt-6 border-t border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-gray-900">Verification Result</h3>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
                  verificationResult.status === 'VERIFIED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : verificationResult.status === 'REVIEW_REQUIRED'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {verificationResult.status}
              </span>
            </div>

            <div className="bg-gray-50 rounded-xl p-5 border border-gray-200 text-xs space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <span className="text-gray-500">Provider:</span>
                  <p className="font-bold text-gray-900 text-sm">{verificationResult.provider}</p>
                </div>
                <div>
                  <span className="text-gray-500">Reference:</span>
                  <p className="font-mono font-bold text-gray-900 text-sm">
                    {verificationResult.transactionReference || 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">Verified Amount:</span>
                  <p className="font-bold text-gray-900 text-sm">
                    {verificationResult.amount} {verificationResult.currency}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">Verification Time:</span>
                  <p className="font-medium text-gray-900">
                    {verificationResult.verifiedAt
                      ? new Date(verificationResult.verifiedAt).toLocaleTimeString()
                      : 'N/A'}
                  </p>
                </div>
              </div>

              {verificationResult.notes && verificationResult.notes.length > 0 && (
                <div className="pt-3 border-t border-gray-200">
                  <span className="font-semibold text-gray-700">Audit Notes:</span>
                  <ul className="list-disc pl-4 mt-1 text-gray-600 space-y-0.5">
                    {verificationResult.notes.map((note: string, idx: number) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Pending Manual Review Queue */}
      {reviewQueue.length > 0 && (
        <div className="bg-white rounded-2xl border border-amber-200/80 shadow-sm p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                <span>Manual Review Queue ({reviewQueue.length})</span>
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Flagged payments (geo-restricted Telebirr/M-Pesa, inconclusive OCR, or unavailable bank endpoints) awaiting staff decision.
              </p>
            </div>
          </div>

          <div className="divide-y divide-gray-100">
            {reviewQueue.map((item) => (
              <div key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-[#5547E8] bg-[#5547E8]/10 px-2 py-0.5 rounded">
                      {item.providerCode}
                    </span>
                    <span className="font-mono font-bold text-gray-900">
                      {item.paymentRequest?.reference || item.paymentRequestId}
                    </span>
                    <span className="font-bold text-gray-700">
                      {item.paymentRequest?.amount} {item.paymentRequest?.currency || 'ETB'}
                    </span>
                  </div>
                  <p className="text-gray-600 font-mono break-all">Evidence: {item.evidenceValue}</p>
                  {item.failureReason && <p className="text-amber-700">{item.failureReason}</p>}
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    disabled={reviewLoadingId === item.id}
                    onClick={() => handleResolveReview(item.id, 'APPROVE')}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                  >
                    Approve & Verify
                  </button>
                  <button
                    type="button"
                    disabled={reviewLoadingId === item.id}
                    onClick={() => handleResolveReview(item.id, 'REJECT')}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
