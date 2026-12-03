import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import {
  CheckoutSessionPublicDto,
  CheckoutProviderPublicConfig,
  EvidenceType,
} from '@easypay/shared';
import { ProviderSelector } from '../components/checkout/ProviderSelector';
import { ProviderForm } from '../components/checkout/ProviderForm';
import { VerificationStatusView } from '../components/checkout/VerificationStatusView';
import {
  ShieldCheck,
  Building2,
  Lock,
  Clock,
  AlertCircle,
  HelpCircle,
  X,
  CreditCard,
} from 'lucide-react';

export const CheckoutPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [searchParams] = useSearchParams();

  const [session, setSession] = useState<CheckoutSessionPublicDto | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<CheckoutProviderPublicConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  // Check if loaded in an iframe for embedded mode
  const isEmbedded = window.self !== window.top;

  // Load checkout session data
  const loadSession = async () => {
    if (!sessionId) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const data: CheckoutSessionPublicDto = await api.checkout.getSession(sessionId);
      setSession(data);

      // If already has a selected provider from URL query (e.g. ?provider=CBE)
      const requestedProvider = searchParams.get('provider');
      if (requestedProvider && data.supportedProviders) {
        const found = data.supportedProviders.find(
          (p) => p.code.toUpperCase() === requestedProvider.toUpperCase()
        );
        if (found) setSelectedProvider(found);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Unable to load checkout session. It may have expired or been removed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
  }, [sessionId]);

  // Handle Evidence Submission
  const handleSubmitEvidence = async (data: {
    evidenceType: EvidenceType;
    evidenceValue: string;
    file?: File;
    extraFields?: Record<string, any>;
  }) => {
    if (!session || !selectedProvider) return;

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      // Optimistically update status to VERIFYING for real-time customer feedback
      setSession((prev) => (prev ? { ...prev, status: 'VERIFYING' } : null));

      let payload: FormData | Record<string, any>;

      if (data.file) {
        const formData = new FormData();
        formData.append('provider', selectedProvider.code);
        formData.append('evidenceType', 'RECEIPT_UPLOAD');
        formData.append('receiptImage', data.file);
        if (data.extraFields) {
          formData.append('extraFields', JSON.stringify(data.extraFields));
        }
        payload = formData;
      } else {
        payload = {
          provider: selectedProvider.code,
          evidenceType: data.evidenceType,
          evidenceValue: data.evidenceValue,
          transactionReference:
            data.evidenceType === 'TRANSACTION_REFERENCE' ? data.evidenceValue : undefined,
          receiptUrl: data.evidenceType === 'RECEIPT_URL' ? data.evidenceValue : undefined,
          extraFields: data.extraFields,
        };
      }

      const res = await api.checkout.submitEvidence(session.id, payload);

      // Refresh session state with verified result from backend
      setSession((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          status: res.status,
          completedAt: res.completedAt,
          verificationResult: res.verificationResult,
        };
      });

      // PostMessage to parent window for Embedded Checkout integration
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'EASYPAY_CHECKOUT_EVENT',
            status: res.status,
            checkoutSessionId: session.id,
            verificationResult: res.verificationResult,
          },
          '*'
        );
      }
    } catch (err: any) {
      // Revert status to UNVERIFIED and display error message
      setSession((prev) => (prev ? { ...prev, status: 'UNVERIFIED' } : null));
      setErrorMessage(err.message || 'Payment verification failed. Please re-check the reference.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Cancellation
  const handleCancelSession = async () => {
    if (!session) return;
    if (window.confirm('Are you sure you want to cancel this payment?')) {
      try {
        await api.checkout.cancelSession(session.id);
        setSession((prev) => (prev ? { ...prev, status: 'CANCELLED' } : null));

        if (session.cancelUrl) {
          window.location.href = session.cancelUrl;
        }
      } catch (err: any) {
        alert(err.message || 'Could not cancel session.');
      }
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FC] flex flex-col items-center justify-center p-4">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5547E8]" />
        <p className="mt-4 text-xs font-semibold text-gray-500 tracking-wide uppercase">
          Loading Secure Checkout...
        </p>
      </div>
    );
  }

  if (errorMessage && !session) {
    return (
      <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-gray-900">Checkout Session Unavailable</h2>
          <p className="text-xs text-gray-500 leading-relaxed">{errorMessage}</p>
          <a
            href="/"
            className="inline-block text-xs font-semibold text-[#5547E8] hover:underline pt-2"
          >
            ← Return to EasyPay Home
          </a>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const { organization, paymentRequest, status } = session;
  const brandColor = organization.brandColor || '#5547E8';
  const showForm = status === 'AWAITING_PAYMENT' || status === 'CREATED';

  return (
    <div className={`min-h-screen bg-[#F8F9FC] text-gray-900 flex flex-col justify-between ${isEmbedded ? 'p-2' : 'py-8 px-4 sm:px-6 lg:px-8'}`}>
      <div className="max-w-xl w-full mx-auto space-y-4">
        {/* Main Card */}
        <div className="bg-white rounded-2xl shadow-md border border-gray-200/80 overflow-hidden">
          {/* Top Brand Bar */}
          <div
            className="h-2 w-full"
            style={{ backgroundColor: brandColor }}
          />

          {/* Header Section */}
          <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-center justify-between">
            {/* Merchant Identity */}
            <div className="flex items-center space-x-3">
              {organization.logoUrl ? (
                <img
                  src={organization.logoUrl}
                  alt={organization.name}
                  className="w-10 h-10 rounded-xl object-contain border border-gray-200 bg-white p-1"
                />
              ) : (
                <div
                  className="w-10 h-10 rounded-xl text-white font-bold flex items-center justify-center shadow-xs"
                  style={{ backgroundColor: brandColor }}
                >
                  <Building2 className="w-5 h-5" />
                </div>
              )}
              <div>
                <h1 className="text-sm font-bold text-gray-900 leading-tight">
                  {organization.name}
                </h1>
                <p className="text-[11px] text-gray-500 flex items-center space-x-1">
                  <Lock className="w-3 h-3 text-emerald-600" />
                  <span>Secure Payment Verification</span>
                </p>
              </div>
            </div>

            {/* EasyPay Powered Badge */}
            <div className="text-right">
              <div className="flex items-center space-x-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5 text-[#5547E8]" />
                <span className="text-gray-700">EasyPay</span>
              </div>
              <span className="text-[9px] text-gray-400">Verified Platform</span>
            </div>
          </div>

          {/* Order Summary Ribbon */}
          <div className="px-6 py-4 bg-gray-50/80 border-b border-gray-100 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-gray-500 font-medium">
                {paymentRequest.description || 'Order Payment'}
              </p>
              <p className="text-xs font-mono font-semibold text-gray-700">
                Ref: {paymentRequest.reference}
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs text-gray-400 block font-medium">Total Amount</span>
              <span className="text-xl font-black tracking-tight" style={{ color: brandColor }}>
                {paymentRequest.amount.toLocaleString()} {paymentRequest.currency}
              </span>
            </div>
          </div>

          {/* Body Section based on Status */}
          <div className="p-6">
            {showForm ? (
              <>
                {!selectedProvider ? (
                  <ProviderSelector
                    providers={session.supportedProviders}
                    selectedProviderCode={undefined}
                    brandColor={brandColor}
                    onSelect={(prov) => setSelectedProvider(prov)}
                  />
                ) : (
                  <ProviderForm
                    provider={selectedProvider}
                    brandColor={brandColor}
                    amount={paymentRequest.amount}
                    currency={paymentRequest.currency}
                    isSubmitting={isSubmitting}
                    availableProviders={session.supportedProviders}
                    onSwitchProviderCode={(code) => {
                      const target = session.supportedProviders.find(
                        (p) => p.code.toUpperCase() === code.toUpperCase()
                      );
                      if (target) setSelectedProvider(target);
                    }}
                    onSubmit={handleSubmitEvidence}
                    onBack={() => setSelectedProvider(null)}
                  />
                )}
              </>
            ) : (
              <VerificationStatusView
                status={session.status}
                amount={paymentRequest.amount}
                currency={paymentRequest.currency}
                organizationName={organization.name}
                brandColor={brandColor}
                returnUrl={session.returnUrl}
                cancelUrl={session.cancelUrl}
                supportEmail={organization.supportEmail}
                supportPhone={organization.supportPhone}
                verificationResult={session.verificationResult}
                onRetry={() => {
                  setSession((prev) => (prev ? { ...prev, status: 'AWAITING_PAYMENT' } : null));
                }}
                onSwitchProvider={() => {
                  setSession((prev) => (prev ? { ...prev, status: 'AWAITING_PAYMENT' } : null));
                  setSelectedProvider(null);
                }}
              />
            )}
          </div>

          {/* Card Footer */}
          {showForm && (
            <div className="px-6 py-3 bg-gray-50/50 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
              <button
                type="button"
                onClick={handleCancelSession}
                className="hover:text-red-600 transition-colors cursor-pointer"
              >
                Cancel payment
              </button>

              <button
                type="button"
                onClick={() => setIsHelpOpen(!isHelpOpen)}
                className="flex items-center space-x-1 hover:text-gray-800 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Need Help?</span>
              </button>
            </div>
          )}
        </div>

        {/* Customer Help Drawer */}
        {isHelpOpen && (
          <div className="bg-white rounded-xl p-4 border border-gray-200/80 shadow-sm text-xs space-y-2 animate-fadeIn">
            <div className="flex items-center justify-between border-b pb-2">
              <span className="font-bold text-gray-900">Customer Support</span>
              <button onClick={() => setIsHelpOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-gray-600 leading-relaxed">
              For billing questions regarding this {paymentRequest.description || 'order'}, please contact {organization.name} directly:
            </p>
            {organization.supportEmail && (
              <p className="text-gray-700">
                Email: <a href={`mailto:${organization.supportEmail}`} className="text-[#5547E8] font-semibold">{organization.supportEmail}</a>
              </p>
            )}
            {organization.supportPhone && (
              <p className="text-gray-700">
                Phone: <span className="font-semibold text-gray-900">{organization.supportPhone}</span>
              </p>
            )}
          </div>
        )}

        {/* Core EasyPay Trust & Branding Footer */}
        <div className="text-center space-y-1">
          <div className="flex items-center justify-center space-x-1.5 text-xs text-gray-500">
            <Lock className="w-3 h-3 text-emerald-600" />
            <span>End-to-End Encrypted Verification</span>
            <span>•</span>
            <span className="font-bold text-gray-700">EasyPay PVaaS</span>
          </div>
          <p className="text-[10px] text-gray-400">
            EasyPay never asks for your bank password or PIN. Payment confirmation is verified directly against official banking networks.
          </p>
        </div>
      </div>
    </div>
  );
};
