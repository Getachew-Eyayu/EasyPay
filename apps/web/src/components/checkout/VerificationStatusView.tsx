import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  ArrowRight,
  RefreshCw,
  Building2,
  Mail,
  Phone,
  ExternalLink,
} from 'lucide-react';

interface VerificationStatusViewProps {
  status:
    | 'CREATED'
    | 'AWAITING_PAYMENT'
    | 'EVIDENCE_SUBMITTED'
    | 'VERIFYING'
    | 'VERIFIED'
    | 'UNVERIFIED'
    | 'REVIEW_REQUIRED'
    | 'EXPIRED'
    | 'CANCELLED';
  amount: number;
  currency: string;
  organizationName: string;
  brandColor: string;
  returnUrl?: string | null;
  cancelUrl?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  verificationResult?: {
    verified: boolean;
    provider?: string;
    transactionReference?: string;
    verifiedAmount?: number;
    verifiedAt?: string;
    message?: string;
    notes?: string[];
  };
  onRetry: () => void;
  onSwitchProvider: () => void;
}

export const VerificationStatusView: React.FC<VerificationStatusViewProps> = ({
  status,
  amount,
  currency,
  organizationName,
  brandColor,
  returnUrl,
  cancelUrl,
  supportEmail,
  supportPhone,
  verificationResult,
  onRetry,
  onSwitchProvider,
}) => {
  const [countdown, setCountdown] = useState(5);

  // Auto-redirect countdown on successful verification
  useEffect(() => {
    if (status === 'VERIFIED' && returnUrl) {
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            // Notify parent window if embedded in iframe
            if (window.parent && window.parent !== window) {
              window.parent.postMessage(
                {
                  type: 'EASYPAY_CHECKOUT_EVENT',
                  status: 'VERIFIED',
                  returnUrl,
                  verificationResult,
                },
                '*'
              );
            }
            window.location.href = returnUrl;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [status, returnUrl, verificationResult]);

  const handleManualRedirect = () => {
    if (returnUrl) {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'EASYPAY_CHECKOUT_EVENT',
            status: 'VERIFIED',
            returnUrl,
            verificationResult,
          },
          '*'
        );
      }
      window.location.href = returnUrl;
    }
  };

  const handleCancelRedirect = () => {
    const target = cancelUrl || returnUrl;
    if (target) {
      window.location.href = target;
    }
  };

  // --- STATE 1: VERIFYING / EVIDENCE_SUBMITTED ---
  if (status === 'VERIFYING' || status === 'EVIDENCE_SUBMITTED') {
    return (
      <div className="py-8 px-4 text-center space-y-6 animate-fadeIn">
        <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
          <div
            className="absolute inset-0 rounded-full animate-ping opacity-25"
            style={{ backgroundColor: brandColor || '#5547E8' }}
          />
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center text-white shadow-lg"
            style={{ backgroundColor: brandColor || '#5547E8' }}
          >
            <RefreshCw className="w-8 h-8 animate-spin" />
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-lg font-bold text-gray-900 tracking-tight">
            Verifying Transaction...
          </h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            EasyPay is querying the provider endpoint and cross-referencing banking ledgers. This typically takes 3-10 seconds.
          </p>
        </div>

        {/* Real-time verification checklist */}
        <div className="max-w-xs mx-auto text-left bg-gray-50/80 p-3.5 rounded-xl border border-gray-200/60 space-y-2 text-xs">
          <div className="flex items-center space-x-2 text-emerald-700">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span className="font-semibold">Evidence received & formatted</span>
          </div>
          <div className="flex items-center space-x-2 text-indigo-700">
            <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
              <div className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
            </div>
            <span className="font-semibold">Querying bank digital slip endpoint</span>
          </div>
          <div className="flex items-center space-x-2 text-gray-400">
            <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
              <div className="w-1.5 h-1.5 rounded-full bg-gray-300" />
            </div>
            <span>Evaluating amount & anti-duplicate rules</span>
          </div>
        </div>
      </div>
    );
  }

  // --- STATE 2: VERIFIED (SUCCESS) ---
  if (status === 'VERIFIED') {
    return (
      <div className="py-6 px-4 text-center space-y-6 animate-fadeIn">
        {/* Success Icon */}
        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-sm ring-8 ring-emerald-50">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <div className="space-y-1">
          <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 rounded-full">
            Payment Confirmed
          </span>
          <h3 className="text-xl font-bold text-gray-900 tracking-tight pt-1">
            Payment Verified!
          </h3>
          <p className="text-xs text-gray-500">
            The transaction was confirmed directly by the payment provider.
          </p>
        </div>

        {/* Transaction Summary Card */}
        <div className="bg-gray-50/90 rounded-xl p-4 border border-gray-200/80 text-left space-y-2 text-xs">
          <div className="flex justify-between py-1 border-b border-gray-200/50">
            <span className="text-gray-500">Organization:</span>
            <span className="font-bold text-gray-900">{organizationName}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-gray-200/50">
            <span className="text-gray-500">Verified Amount:</span>
            <span className="font-bold text-emerald-700">
              {(verificationResult?.verifiedAmount || amount).toLocaleString()} {currency}
            </span>
          </div>
          {verificationResult?.provider && (
            <div className="flex justify-between py-1 border-b border-gray-200/50">
              <span className="text-gray-500">Provider:</span>
              <span className="font-semibold text-gray-800">{verificationResult.provider}</span>
            </div>
          )}
          {verificationResult?.transactionReference && (
            <div className="flex justify-between py-1 border-b border-gray-200/50">
              <span className="text-gray-500">Reference:</span>
              <span className="font-mono font-semibold text-gray-900">
                {verificationResult.transactionReference}
              </span>
            </div>
          )}
          <div className="flex justify-between py-1">
            <span className="text-gray-500">Status:</span>
            <span className="font-bold text-emerald-700 flex items-center space-x-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>VERIFIED</span>
            </span>
          </div>
        </div>

        {/* Return to Organization CTA & Countdown */}
        {returnUrl ? (
          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={handleManualRedirect}
              style={{ backgroundColor: brandColor || '#5547E8' }}
              className="w-full py-3 px-4 rounded-xl text-white font-bold text-sm shadow-md hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center space-x-2 cursor-pointer"
            >
              <span>Continue to {organizationName}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <p className="text-[11px] text-gray-500">
              Auto-redirecting in <span className="font-bold text-gray-800">{countdown}</span> seconds...
            </p>
          </div>
        ) : (
          <p className="text-xs text-gray-500">
            You may now close this window or return to {organizationName}.
          </p>
        )}
      </div>
    );
  }

  // --- STATE 3: UNVERIFIED (FAILED) ---
  if (status === 'UNVERIFIED') {
    return (
      <div className="py-6 px-4 text-center space-y-6 animate-fadeIn">
        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto shadow-sm ring-8 ring-red-50">
          <XCircle className="w-10 h-10" />
        </div>

        <div className="space-y-1">
          <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-red-100 text-red-800 rounded-full">
            Verification Unsuccessful
          </span>
          <h3 className="text-xl font-bold text-gray-900 tracking-tight pt-1">
            Payment Not Verified
          </h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            {verificationResult?.message ||
              'The payment details could not be verified against the provider digital ledger. Please verify your reference number and try again.'}
          </p>
        </div>

        {/* Helpful Tips */}
        <div className="bg-amber-50/80 rounded-xl p-3.5 border border-amber-200/60 text-left text-xs space-y-1.5 text-amber-900">
          <p className="font-semibold flex items-center space-x-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
            <span>Possible reasons:</span>
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[11px] text-amber-800">
            <li>The reference digits were mistyped.</li>
            <li>The bank takes 1-2 minutes to publish the digital slip after transfer.</li>
            <li>The payment was sent to a different account number.</li>
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-2">
          <button
            type="button"
            onClick={onRetry}
            style={{ backgroundColor: brandColor || '#5547E8' }}
            className="w-full py-3 px-4 rounded-xl text-white font-bold text-sm shadow-md hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center space-x-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try Again / Re-enter Reference</span>
          </button>

          <button
            type="button"
            onClick={onSwitchProvider}
            className="w-full py-2.5 px-4 rounded-xl border border-gray-300 text-gray-700 font-semibold text-xs hover:bg-gray-50 transition-colors"
          >
            Choose a Different Provider
          </button>
        </div>
      </div>
    );
  }

  // --- STATE 4: REVIEW REQUIRED ---
  if (status === 'REVIEW_REQUIRED') {
    return (
      <div className="py-6 px-4 text-center space-y-6 animate-fadeIn">
        <div className="w-16 h-16 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto shadow-sm ring-8 ring-amber-50">
          <Clock className="w-10 h-10" />
        </div>

        <div className="space-y-1">
          <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 rounded-full">
            Under Manual Review
          </span>
          <h3 className="text-xl font-bold text-gray-900 tracking-tight pt-1">
            Receipt Submitted for Review
          </h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto leading-relaxed">
            Your payment evidence was successfully logged. An administrative officer at{' '}
            <span className="font-semibold text-gray-800">{organizationName}</span> will manually reconcile this transaction.
          </p>
        </div>

        {/* Merchant Support Info */}
        {(supportEmail || supportPhone) && (
          <div className="bg-gray-50 rounded-xl p-3.5 border border-gray-200/60 text-left text-xs space-y-2">
            <span className="font-bold text-gray-700 block">Need assistance? Contact support:</span>
            {supportEmail && (
              <div className="flex items-center space-x-2 text-gray-600">
                <Mail className="w-3.5 h-3.5 text-gray-400" />
                <a href={`mailto:${supportEmail}`} className="text-[#5547E8] hover:underline">
                  {supportEmail}
                </a>
              </div>
            )}
            {supportPhone && (
              <div className="flex items-center space-x-2 text-gray-600">
                <Phone className="w-3.5 h-3.5 text-gray-400" />
                <span>{supportPhone}</span>
              </div>
            )}
          </div>
        )}

        {returnUrl && (
          <div className="pt-2">
            <button
              type="button"
              onClick={handleManualRedirect}
              className="w-full py-2.5 px-4 rounded-xl border border-gray-300 text-gray-700 font-semibold text-xs hover:bg-gray-50 transition-colors flex items-center justify-center space-x-1.5"
            >
              <span>Return to {organizationName}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // --- STATE 5: EXPIRED ---
  if (status === 'EXPIRED') {
    return (
      <div className="py-8 px-4 text-center space-y-4 animate-fadeIn">
        <div className="w-16 h-16 bg-gray-100 text-gray-500 rounded-full flex items-center justify-center mx-auto shadow-sm">
          <Clock className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-gray-900">Checkout Session Expired</h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            This checkout session has expired. For your security, please restart payment from {organizationName}.
          </p>
        </div>
        {cancelUrl && (
          <div className="pt-2">
            <button
              type="button"
              onClick={handleCancelRedirect}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-gray-900 text-white hover:bg-gray-800 transition-colors"
            >
              Return to Organization
            </button>
          </div>
        )}
      </div>
    );
  }

  // --- STATE 6: CANCELLED ---
  if (status === 'CANCELLED') {
    return (
      <div className="py-8 px-4 text-center space-y-4 animate-fadeIn">
        <div className="w-16 h-16 bg-gray-100 text-gray-500 rounded-full flex items-center justify-center mx-auto shadow-sm">
          <XCircle className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-gray-900">Payment Cancelled</h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            This checkout session was cancelled. No charges were verified.
          </p>
        </div>
        {cancelUrl && (
          <div className="pt-2">
            <button
              type="button"
              onClick={handleCancelRedirect}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-gray-900 text-white hover:bg-gray-800 transition-colors"
            >
              Return to Organization
            </button>
          </div>
        )}
      </div>
    );
  }

  return null;
};
