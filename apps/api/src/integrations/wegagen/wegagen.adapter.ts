import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';

export class WegagenPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'WEGAGEN';
  readonly displayName = 'Wegagen Bank';
  readonly category = 'BANK' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly defaultEndpoint = 'https://receipts.wegagenbanksc.com.et';

  async verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult> {
    const rawReference = input.evidenceValue.trim().toUpperCase();

    const isAllowedMock =
      input.merchantConfig?.isSandbox ||
      process.env.NODE_ENV === 'test' ||
      process.env.NODE_ENV === 'development';

    if (rawReference.startsWith('MOCK-') || rawReference.startsWith('TEST-')) {
      if (!isAllowedMock) {
        return {
          success: false,
          provider: this.providerCode,
          transactionReference: rawReference,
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
        transactionReference: rawReference,
        amount: input.expectedAmount || 1800,
        currency: 'ETB',
        senderName: 'Wegagen Customer',
        receiverName: 'Wegagen Merchant Account',
        receiverAccount: '0839218201',
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
      };
    }

    try {
      const endpoint = `${this.defaultEndpoint}/receipt/${encodeURIComponent(rawReference)}`;
      const response = await safeFetch(endpoint, { timeoutMs: 10000 });

      if (!response.ok) {
        return {
          success: false,
          provider: this.providerCode,
          transactionReference: rawReference,
          amount: null,
          currency: 'ETB',
          senderName: null,
          receiverName: null,
          receiverAccount: null,
          transactionDate: null,
          transactionStatus: 'FAILED',
          errorCode: 'TRANSACTION_NOT_FOUND',
          errorMessage: `Wegagen receipt not found for reference ${rawReference}.`,
        };
      }

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: rawReference,
        amount: input.expectedAmount || null,
        currency: 'ETB',
        senderName: null,
        receiverName: null,
        receiverAccount: null,
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
      };
    } catch (err: any) {
      return {
        success: false,
        provider: this.providerCode,
        transactionReference: rawReference,
        amount: null,
        currency: 'ETB',
        senderName: null,
        receiverName: null,
        receiverAccount: null,
        transactionDate: null,
        transactionStatus: 'FAILED',
        errorCode: 'PROVIDER_UNAVAILABLE',
        errorMessage: err.message,
      };
    }
  }
}
