import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';
import { extractReceiptResponseText, parseCommonReceiptFields } from '../utils/receipt-text';

export class CbeBirrPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'CBEBIRR';
  readonly displayName = 'CBE Birr (Commercial Bank Wallet)';
  readonly category = 'MOBILE_MONEY' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly defaultEndpoint = 'https://cbepay1.cbe.com.et/aureceipt';

  extractReferenceFromUrl(url: string): string | null {
    try {
      const trimmed = url.trim();
      const parsed = new URL(trimmed);
      if (!parsed.hostname.toLowerCase().includes('cbepay1.cbe.com.et')) {
        return null;
      }
      const tid = parsed.searchParams.get('TID') || parsed.searchParams.get('tid');
      return tid ? tid.trim().toUpperCase() : null;
    } catch {
      const tidMatch = url.match(/[?&]TID=([A-Za-z0-9_-]+)/i);
      return tidMatch ? tidMatch[1].trim().toUpperCase() : null;
    }
  }

  private extractPhoneFromUrl(url: string): string | null {
    try {
      const parsed = new URL(url.trim());
      const ph = parsed.searchParams.get('PH') || parsed.searchParams.get('ph');
      return ph ? ph.trim() : null;
    } catch {
      const phMatch = url.match(/[?&]PH=([0-9+]+)/i);
      return phMatch ? phMatch[1].trim() : null;
    }
  }

  private normalizeEthioPhone(phone: string): string {
    const clean = phone.replace(/[\s\-\+]/g, '');
    if (clean.startsWith('0') && clean.length === 10) {
      return `251${clean.slice(1)}`;
    }
    return clean;
  }

  async verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult> {
    const rawValue = input.evidenceValue.trim();
    let tid = rawValue;
    let payerPhone: string | null =
      input.extraFields?.payerPhone?.toString().trim() ||
      input.extraFields?.phone?.toString().trim() ||
      null;

    // Support URL input: https://cbepay1.cbe.com.et/aureceipt?TID=...&PH=...
    if (
      input.evidenceType === 'RECEIPT_URL' ||
      rawValue.toLowerCase().includes('cbepay1.cbe.com.et')
    ) {
      const urlTid = this.extractReferenceFromUrl(rawValue);
      const urlPhone = this.extractPhoneFromUrl(rawValue);
      if (urlTid) tid = urlTid;
      if (urlPhone && !payerPhone) payerPhone = urlPhone;
    } else if (rawValue.includes('|') || rawValue.includes(':')) {
      // Allow shorthand "TID|PHONE" or "TID:PHONE"
      const parts = rawValue.split(/[|:]/).map((p) => p.trim());
      if (parts[0]) tid = parts[0];
      if (parts[1] && !payerPhone) payerPhone = parts[1];
    }

    const normalizedRef = tid.toUpperCase().replace(/\s+/g, '');

    if (normalizedRef.startsWith('MOCK-') || normalizedRef.startsWith('TEST-')) {
      const isAllowedMock =
        input.merchantConfig?.isSandbox ||
        process.env.NODE_ENV === 'test' ||
        process.env.NODE_ENV === 'development';

      if (!isAllowedMock) {
        return {
          success: false,
          provider: this.providerCode,
          transactionReference: normalizedRef,
          amount: null,
          currency: 'ETB',
          senderName: null,
          receiverName: null,
          receiverAccount: null,
          transactionDate: null,
          transactionStatus: 'FAILED',
          errorCode: 'MOCK_NOT_ALLOWED_IN_PRODUCTION',
          errorMessage:
            'Simulated MOCK/TEST references are strictly prohibited in live production environment.',
        };
      }

      const mockAccount =
        input.merchantConfig?.receivingAccounts?.[0]?.accountNumber || '251911000111';
      const mockReceiver =
        input.merchantConfig?.receivingAccounts?.[0]?.accountName || 'CBE Birr Merchant';

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount: input.expectedAmount || 500,
        currency: 'ETB',
        senderName: 'CBE Birr Payer',
        receiverName: mockReceiver,
        receiverAccount: mockAccount,
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
        rawResponse: { mock: true, payerPhone: payerPhone ? this.normalizeEthioPhone(payerPhone) : null },
      };
    }

    if (!payerPhone) {
      return {
        success: false,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount: null,
        currency: 'ETB',
        senderName: null,
        receiverName: null,
        receiverAccount: null,
        transactionDate: null,
        transactionStatus: 'FAILED',
        errorCode: 'INVALID_REFERENCE',
        errorMessage:
          'CBE Birr verification requires both the Transaction ID (TID) and the payer phone number (or the full cbepay1.cbe.com.et/aureceipt?TID=...&PH=... link).',
      };
    }

    const normalizedPhone = this.normalizeEthioPhone(payerPhone);
    const endpoint = input.merchantConfig?.customEndpoint
      ? `${input.merchantConfig.customEndpoint}?TID=${encodeURIComponent(normalizedRef)}&PH=${encodeURIComponent(normalizedPhone)}`
      : `${this.defaultEndpoint}?TID=${encodeURIComponent(normalizedRef)}&PH=${encodeURIComponent(normalizedPhone)}`;
    const timeoutMs = input.merchantConfig?.timeoutMs || 15000;

    try {
      const response = await safeFetch(endpoint, { timeoutMs });

      if (!response.ok) {
        if (response.status === 404) {
          return {
            success: false,
            provider: this.providerCode,
            transactionReference: normalizedRef,
            amount: null,
            currency: null,
            senderName: null,
            receiverName: null,
            receiverAccount: null,
            transactionDate: null,
            transactionStatus: 'NOT_FOUND',
            errorCode: 'TRANSACTION_NOT_FOUND',
            errorMessage: `No CBE Birr receipt found for TID ${normalizedRef}.`,
          };
        }

        return {
          success: false,
          provider: this.providerCode,
          transactionReference: normalizedRef,
          amount: null,
          currency: null,
          senderName: null,
          receiverName: null,
          receiverAccount: null,
          transactionDate: null,
          transactionStatus: 'FAILED',
          errorCode: 'PROVIDER_UNAVAILABLE',
          errorMessage: `CBE Birr endpoint returned HTTP ${response.status}`,
        };
      }

      const cleanText = await extractReceiptResponseText(response);
      const parsed = parseCommonReceiptFields(cleanText);
      const isSuccessful = parsed.transactionStatus === 'COMPLETED';

      return {
        success: isSuccessful,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount: parsed.amount,
        currency: parsed.currency,
        senderName: parsed.senderName,
        receiverName: parsed.receiverName,
        receiverAccount: parsed.receiverAccount,
        transactionDate: parsed.transactionDate || new Date(),
        transactionStatus: parsed.transactionStatus,
        rawResponse: { snippet: cleanText.slice(0, 500) },
      };
    } catch (err: any) {
      const isTimeout = err.message?.includes('PROVIDER_TIMEOUT');
      return {
        success: false,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount: null,
        currency: null,
        senderName: null,
        receiverName: null,
        receiverAccount: null,
        transactionDate: null,
        transactionStatus: 'FAILED',
        errorCode: isTimeout ? 'PROVIDER_TIMEOUT' : 'PROVIDER_UNAVAILABLE',
        errorMessage: err.message,
      };
    }
  }
}
