import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';

export class SiinqeePaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'SIINQEE';
  readonly displayName = 'Siinqee Bank';
  readonly category = 'BANK' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly defaultEndpoint = 'https://receipts.siinqeebank.com:871/generate';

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
        amount: input.expectedAmount || 2200,
        currency: 'ETB',
        senderName: 'Siinqee Payer',
        receiverName: 'Siinqee Merchant Account',
        receiverAccount: '1100229988',
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
      };
    }

    try {
      const endpoint = `${this.defaultEndpoint}/${encodeURIComponent(rawReference)}`;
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
          errorMessage: `Siinqee Bank receipt not found for reference ${rawReference}.`,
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
        transactionStatus: 'REVIEW_REQUIRED',
        errorCode: 'PROVIDER_UNAVAILABLE',
        errorMessage: `Siinqee Bank endpoint health unstable: ${err.message}`,
      };
    }
  }
}
