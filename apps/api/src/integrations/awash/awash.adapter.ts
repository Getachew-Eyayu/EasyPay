import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';

export class AwashPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'AWASH';
  readonly displayName = 'Awash Bank';
  readonly category = 'BANK' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly defaultEndpoint = 'https://awashpay.awashbank.com:8225';

  extractReferenceFromUrl(url: string): string | null {
    try {
      const match = url.trim().match(/awashpay\.awashbank\.com(?::\d+)?\/(-[a-zA-Z0-9_-]+)/i);
      if (match && match[1]) {
        return match[1];
      }
      return null;
    } catch {
      return null;
    }
  }

  async verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult> {
    let rawReference = input.evidenceValue.trim();

    if (input.evidenceType === 'RECEIPT_URL') {
      const extracted = this.extractReferenceFromUrl(rawReference);
      if (extracted) {
        rawReference = extracted;
      }
    }

    const normalizedRef = rawReference.replace(/\s+/g, '');

    // Handle development / test mock references for sandbox & automated testing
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
          errorMessage: 'Simulated MOCK/TEST references are strictly prohibited in live production environment.',
        };
      }

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount: input.expectedAmount || 1200,
        currency: 'ETB',
        senderName: 'Test Payer',
        receiverName: 'Awash Merchant Account',
        receiverAccount: '01320491823900',
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
        rawResponse: { mock: true },
      };
    }

    const endpoint =
      input.merchantConfig?.customEndpoint ||
      `${this.defaultEndpoint}/${encodeURIComponent(normalizedRef)}`;
    const timeoutMs = input.merchantConfig?.timeoutMs || 10000;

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
            errorMessage: `Awash Bank receipt was not found for identifier ${normalizedRef}.`,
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
          errorMessage: `Awash endpoint returned HTTP ${response.status}`,
        };
      }

      const text = response.text;
      let amount: number | null = null;
      const amountMatch = text.match(/([\d,]+(?:\.\d{2})?)\s*ETB/i);
      if (amountMatch && amountMatch[1]) {
        amount = parseFloat(amountMatch[1].replace(/,/g, ''));
      }

      return {
        success: amount !== null && amount > 0,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount,
        currency: 'ETB',
        senderName: null,
        receiverName: null,
        receiverAccount: null,
        transactionDate: new Date(),
        transactionStatus: amount !== null ? 'COMPLETED' : 'INCONCLUSIVE',
        rawResponse: { snippet: text.slice(0, 300) },
      };
    } catch (err: any) {
      const isTimeout = err.message.includes('PROVIDER_TIMEOUT');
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
