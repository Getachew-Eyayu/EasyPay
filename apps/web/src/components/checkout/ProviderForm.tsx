import React, { useState, useMemo } from 'react';
import {
  CheckoutProviderPublicConfig,
  EvidenceType,
  parsePastedReceiptMessage,
} from '@easypay/shared';
import {
  Copy,
  Check,
  Upload,
  Link as LinkIcon,
  FileText,
  AlertCircle,
  HelpCircle,
  ArrowRight,
} from 'lucide-react';

interface ProviderFormProps {
  provider: CheckoutProviderPublicConfig;
  brandColor: string;
  amount: number;
  currency: string;
  isSubmitting: boolean;
  availableProviders?: CheckoutProviderPublicConfig[];
  onSwitchProviderCode?: (code: string) => void;
  onSubmit: (data: {
    evidenceType: EvidenceType;
    evidenceValue: string;
    file?: File;
    extraFields?: Record<string, any>;
  }) => void;
  onBack: () => void;
}

export const ProviderForm: React.FC<ProviderFormProps> = ({
  provider,
  brandColor,
  amount,
  currency,
  isSubmitting,
  availableProviders,
  onSwitchProviderCode,
  onSubmit,
  onBack,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<EvidenceType>(
    provider.supportedMethods.includes('TRANSACTION_REFERENCE')
      ? 'TRANSACTION_REFERENCE'
      : provider.supportedMethods[0] || 'TRANSACTION_REFERENCE'
  );

  const [referenceValue, setReferenceValue] = useState('');
  const [urlValue, setUrlValue] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [extraFieldValues, setExtraFieldValues] = useState<Record<string, string>>({});
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleCopyAccount = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setFormError('Receipt image must be smaller than 5MB.');
        return;
      }
      setUploadedFile(file);
      setFormError(null);
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => setFilePreview(reader.result as string);
        reader.readAsDataURL(file);
      } else {
        setFilePreview(null);
      }
    }
  };

  const parsedLinkOrSms = useMemo(() => {
    const raw = selectedMethod === 'RECEIPT_URL' ? urlValue : referenceValue;
    return parsePastedReceiptMessage(raw);
  }, [selectedMethod, urlValue, referenceValue]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (selectedMethod === 'TRANSACTION_REFERENCE') {
      if (!referenceValue.trim()) {
        setFormError('Please enter the transaction reference number or paste your confirmation SMS.');
        return;
      }
      const parsed = parsePastedReceiptMessage(referenceValue);
      onSubmit({
        evidenceType: parsed.extractedUrl ? 'RECEIPT_URL' : 'TRANSACTION_REFERENCE',
        evidenceValue: parsed.recommendedValue,
        extraFields: extraFieldValues,
      });
    } else if (selectedMethod === 'RECEIPT_URL') {
      if (!urlValue.trim()) {
        setFormError('Please paste the digital receipt link or full bank confirmation SMS message.');
        return;
      }
      const parsed = parsePastedReceiptMessage(urlValue);
      if (!parsed.extractedUrl && !parsed.extractedReference) {
        setFormError(
          'Could not detect a receipt link (https://...) or transaction reference inside your message. Please paste the full SMS or receipt link.'
        );
        return;
      }
      onSubmit({
        evidenceType: parsed.extractedUrl ? 'RECEIPT_URL' : 'TRANSACTION_REFERENCE',
        evidenceValue: parsed.recommendedValue,
        extraFields: extraFieldValues,
      });
    } else if (selectedMethod === 'RECEIPT_UPLOAD') {
      if (!uploadedFile) {
        setFormError('Please select or upload a clear receipt screenshot or photo.');
        return;
      }
      onSubmit({
        evidenceType: 'RECEIPT_UPLOAD',
        evidenceValue: uploadedFile.name,
        file: uploadedFile,
        extraFields: extraFieldValues,
      });
    }
  };

  // Find primary field configuration for reference input
  const referenceField = provider.fields?.find((f) => f.name === 'reference') || {
    label: `${provider.name} Transaction Reference`,
    placeholder: 'Enter transaction reference number',
    helperText: 'Found on your SMS or confirmation receipt',
  };

  // Extra provider-specific fields (e.g. accountSuffix for BOA)
  const extraFields = provider.fields?.filter((f) => f.name !== 'reference') || [];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Provider Header with Back Button */}
      <div className="flex items-center justify-between pb-4 border-b border-gray-100">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="text-xs font-semibold text-gray-500 hover:text-gray-900 flex items-center transition-colors disabled:opacity-50"
        >
          ← Change Provider
        </button>
        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 uppercase tracking-wider">
          {provider.code}
        </span>
      </div>

      {/* Step 1: Payment Instructions & Merchant Receiving Account */}
      <div className="rounded-xl border border-gray-200/80 bg-gray-50/70 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gray-800 uppercase tracking-wide">
            1. Transfer To Account
          </span>
          <span className="text-xs font-bold text-[#5547E8]">
            Amount: {amount.toLocaleString()} {currency}
          </span>
        </div>

        {provider.receivingAccount ? (
          <div className="bg-white p-3.5 rounded-lg border border-gray-200/60 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-[11px] text-gray-500">
                {provider.category === 'MOBILE_MONEY' ? 'Merchant Till / Shortcode' : 'Account Number'}
              </p>
              <p className="text-base font-bold text-gray-900 tracking-wide font-mono">
                {provider.receivingAccount.accountNumber}
              </p>
              <p className="text-xs text-gray-600 font-medium">
                {provider.receivingAccount.accountName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopyAccount(provider.receivingAccount!.accountNumber)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gray-50 flex items-center space-x-1.5 text-gray-700 transition-colors"
            >
              {copiedAccount ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-gray-500" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <p className="text-xs text-gray-600 italic">
            Please make the payment using your {provider.name} account.
          </p>
        )}

        <p className="text-xs text-gray-600 leading-relaxed">
          {provider.instructions}
        </p>
      </div>

      {/* Step 2: Select Evidence Submission Method */}
      <div className="space-y-2">
        <label className="block text-xs font-bold text-gray-800 uppercase tracking-wide">
          2. Submit Payment Evidence
        </label>

        {/* Method Switcher Tabs */}
        {provider.supportedMethods.length > 1 && (
          <div className="flex p-1 bg-gray-100 rounded-lg space-x-1">
            {provider.supportedMethods.includes('TRANSACTION_REFERENCE') && (
              <button
                type="button"
                onClick={() => setSelectedMethod('TRANSACTION_REFERENCE')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center space-x-1.5 transition-all ${
                  selectedMethod === 'TRANSACTION_REFERENCE'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Reference Number</span>
              </button>
            )}

            {provider.supportedMethods.includes('RECEIPT_URL') && (
              <button
                type="button"
                onClick={() => setSelectedMethod('RECEIPT_URL')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center space-x-1.5 transition-all ${
                  selectedMethod === 'RECEIPT_URL'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span>Link or SMS</span>
              </button>
            )}

            {provider.supportedMethods.includes('RECEIPT_UPLOAD') && (
              <button
                type="button"
                onClick={() => setSelectedMethod('RECEIPT_UPLOAD')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center space-x-1.5 transition-all ${
                  selectedMethod === 'RECEIPT_UPLOAD'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Receipt</span>
              </button>
            )}
          </div>
        )}

        {/* Method A: Reference Number Input */}
        {selectedMethod === 'TRANSACTION_REFERENCE' && (
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">
              {referenceField.label}
            </label>
            <input
              type="text"
              value={referenceValue}
              onChange={(e) => setReferenceValue(e.target.value)}
              placeholder={
                provider.code === 'CBE'
                  ? 'FT reference, receipt link, or full CBE SMS'
                  : `${referenceField.placeholder} (or paste confirmation SMS)`
              }
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-medium text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8] transition-all font-mono"
            />
            {referenceValue.trim() && parsedLinkOrSms.isMessage && (parsedLinkOrSms.extractedUrl || parsedLinkOrSms.extractedReference) && (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 flex items-start space-x-2">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-semibold">
                    {parsedLinkOrSms.extractedUrl ? 'Link detected in message' : 'Reference detected in message'}:
                  </span>{' '}
                  <span className="font-mono break-all">
                    {parsedLinkOrSms.extractedUrl || parsedLinkOrSms.extractedReference}
                  </span>
                  {parsedLinkOrSms.detectedProvider &&
                    parsedLinkOrSms.detectedProvider !== provider.code &&
                    onSwitchProviderCode &&
                    availableProviders?.some((p) => p.code === parsedLinkOrSms.detectedProvider) && (
                      <div className="mt-1">
                        <button
                          type="button"
                          onClick={() => onSwitchProviderCode(parsedLinkOrSms.detectedProvider!)}
                          className="font-bold underline text-[#5547E8] hover:text-[#4335cf]"
                        >
                          Switch provider to {parsedLinkOrSms.detectedProvider} →
                        </button>
                      </div>
                    )}
                </div>
              </div>
            )}
            <p className="text-[11px] text-gray-500 flex items-center space-x-1">
              <HelpCircle className="w-3 h-3 text-gray-400 shrink-0" />
              <span>
                {provider.code === 'CBE'
                  ? 'Tip: Paste your CBE receipt share link (https://mbreciept.cbe.com.et/v2-...) for instant verification.'
                  : referenceField.helperText}
              </span>
            </p>
          </div>
        )}

        {/* Method B: Receipt Link or Pasted SMS Message Input */}
        {selectedMethod === 'RECEIPT_URL' && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-gray-700">
              Receipt Link or Copied SMS Message
            </label>
            <textarea
              rows={3}
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              placeholder="Paste the entire bank SMS confirmation message OR just the receipt link (e.g. https://mbreciept.cbe.com.et/v2-...)"
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-medium text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8] transition-all resize-y"
            />
            {urlValue.trim() && (parsedLinkOrSms.extractedUrl || parsedLinkOrSms.extractedReference) && (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 flex items-start space-x-2">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-semibold">
                    {parsedLinkOrSms.extractedUrl ? 'Receipt link detected' : 'Transaction reference detected'}
                    {parsedLinkOrSms.detectedProvider ? ` (${parsedLinkOrSms.detectedProvider})` : ''}:
                  </span>{' '}
                  <span className="font-mono break-all">
                    {parsedLinkOrSms.extractedUrl || parsedLinkOrSms.extractedReference}
                  </span>
                  {parsedLinkOrSms.detectedProvider &&
                    parsedLinkOrSms.detectedProvider !== provider.code &&
                    onSwitchProviderCode &&
                    availableProviders?.some((p) => p.code === parsedLinkOrSms.detectedProvider) && (
                      <div className="mt-1">
                        <button
                          type="button"
                          onClick={() => onSwitchProviderCode(parsedLinkOrSms.detectedProvider!)}
                          className="font-bold underline text-[#5547E8] hover:text-[#4335cf]"
                        >
                          Switch provider to {parsedLinkOrSms.detectedProvider} →
                        </button>
                      </div>
                    )}
                </div>
              </div>
            )}
            <p className="text-[11px] text-gray-500">
              You can paste the full SMS from your bank or mobile wallet — EasyPay will automatically extract the receipt link.
            </p>
          </div>
        )}

        {/* Method C: Receipt Image Upload */}
        {selectedMethod === 'RECEIPT_UPLOAD' && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-gray-700">
              Upload Screenshot or Confirmation Slip
            </label>
            <div className="border-2 border-dashed border-gray-300 hover:border-gray-400 rounded-xl p-4 text-center cursor-pointer transition-colors relative bg-gray-50/50">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileChange}
                disabled={isSubmitting}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {filePreview ? (
                <div className="space-y-2">
                  <img
                    src={filePreview}
                    alt="Receipt preview"
                    className="max-h-36 mx-auto rounded-lg shadow-xs object-contain border border-gray-200"
                  />
                  <p className="text-xs text-emerald-600 font-semibold flex items-center justify-center space-x-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>{uploadedFile?.name}</span>
                  </p>
                </div>
              ) : (
                <div className="py-4 space-y-1">
                  <Upload className="w-8 h-8 text-gray-400 mx-auto" />
                  <p className="text-xs font-semibold text-gray-700">
                    Click or drag & drop receipt image
                  </p>
                  <p className="text-[11px] text-gray-400">
                    JPG, PNG, WEBP, or PDF up to 5MB (EasyPay OCR automatically scans the reference)
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Extra Provider-Specific Fields */}
        {extraFields.map((field) => (
          <div key={field.id} className="space-y-1.5 pt-2">
            <label className="block text-xs font-semibold text-gray-700">
              {field.label} {field.required ? '*' : '(Optional)'}
            </label>
            <input
              type="text"
              value={extraFieldValues[field.name] || ''}
              onChange={(e) =>
                setExtraFieldValues({ ...extraFieldValues, [field.name]: e.target.value })
              }
              placeholder={field.placeholder}
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-medium text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8] transition-all font-mono"
            />
            {field.helperText && (
              <p className="text-[11px] text-gray-500">{field.helperText}</p>
            )}
          </div>
        ))}
      </div>

      {/* Validation Error Message */}
      {formError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start space-x-2 text-xs text-red-700 animate-fadeIn">
          <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {/* Submit Button */}
      <div className="pt-2">
        <button
          type="submit"
          disabled={isSubmitting}
          style={{ backgroundColor: brandColor || '#5547E8' }}
          className="w-full py-3 px-4 rounded-xl text-white font-bold text-sm shadow-md hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Verifying With Provider...</span>
            </>
          ) : (
            <>
              <span>Verify Payment</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>

      <p className="text-center text-[11px] text-gray-400">
        EasyPay verifies the transaction directly with the bank ledger. Do not close this page until verification completes.
      </p>
    </form>
  );
};
