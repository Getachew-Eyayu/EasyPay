import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';
import { extractReceiptResponseText, parseCommonReceiptFields } from '../utils/receipt-text';

export class EbirrPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'EBIRR';
  readonly displayName = 'eBirr / Coopay-Ebirr (Coopbank & NIB)';
  readonly category = 'MOBILE_MONEY' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly defaultEndpoint = 'https://receipt.ebirr.com';

  extractReferenceFromUrl(url: string): string | null {
    try {
      const parsed = new URL(url.trim());
      if (!parsed.hostname.toLowerCase().includes('receipt.ebirr.com')) {
        return null;
      }
      // Preserve exact path (e.g. "nib/<token>" or "<token>") because eBirr tokens are case-sensitive
      const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, '');
      return cleanPath || null;
    } catch {
      const match = url.trim().match(/receipt\.ebirr\.com\/([a-zA-Z0-9_\/-]+)/i);
      return match && match[1] ? match[1].replace(/\/+$/, '') : null;
    }
  }

  async verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult> {
    let rawToken = input.evidenceValue.trim();

    if (
      input.evidenceType === 'RECEIPT_URL' ||
      rawToken.toLowerCase().includes('receipt.ebirr.com')
    ) {
      const extracted = this.extractReferenceFromUrl(rawToken);
      if (extracted) {
        rawToken = extracted;
      }
    }

    const cleanToken = rawToken.replace(/\s+/g, '');
    const upperToken = cleanToken.toUpperCase();

    if (upperToken.startsWith('MOCK-') || upperToken.startsWith('TEST-')) {
      const isAllowedMock =
        input.merchantConfig?.isSandbox ||
        process.env.NODE_ENV === 'test' ||
        process.env.NODE_ENV === 'development';

      if (!isAllowedMock) {
        return {
          success: false,
          provider: this.providerCode,
          transactionReference: upperToken,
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
        input.merchantConfig?.receivingAccounts?.[0]?.accountNumber || '0911223344';
      const mockReceiver =
        input.merchantConfig?.receivingAccounts?.[0]?.accountName || 'Coopay-Ebirr Merchant';

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: upperToken,
        amount: input.expectedAmount || 750,
        currency: 'ETB',
        senderName: 'eBirr Payer',
        receiverName: mockReceiver,
        receiverAccount: mockAccount,
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
        rawResponse: { mock: true },
      };
    }

    const base = (input.merchantConfig?.customEndpoint || this.defaultEndpoint).replace(/\/+$/, '');
    const safePath = cleanToken
      .split('/')
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const endpoint = `${base}/${safePath}`;
    const timeoutMs = input.merchantConfig?.timeoutMs || 15000;

    try {
      const response = await safeFetch(endpoint, { timeoutMs });

      if (!response.ok) {
        if (response.status === 404) {
          return {
            success: false,
            provider: this.providerCode,
            transactionReference: cleanToken,
            amount: null,
            currency: null,
            senderName: null,
            receiverName: null,
            receiverAccount: null,
            transactionDate: null,
            transactionStatus: 'NOT_FOUND',
            errorCode: 'TRANSACTION_NOT_FOUND',
            errorMessage: `No eBirr receipt found for token ${cleanToken}.`,
          };
        }

        return {
          success: false,
          provider: this.providerCode,
          transactionReference: cleanToken,
          amount: null,
          currency: null,
          senderName: null,
          receiverName: null,
          receiverAccount: null,
          transactionDate: null,
          transactionStatus: 'FAILED',
          errorCode: 'PROVIDER_UNAVAILABLE',
          errorMessage: `eBirr receipt endpoint returned HTTP ${response.status}`,
        };
      }

      const cleanText = await extractReceiptResponseText(response);
      const parsed = parseCommonReceiptFields(cleanText);
      const isSuccessful = parsed.transactionStatus === 'COMPLETED';

      return {
        success: isSuccessful,
        provider: this.providerCode,
        transactionReference: cleanToken,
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
        transactionReference: cleanToken,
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
