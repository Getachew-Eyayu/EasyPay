import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';

export class BunnaPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'BUNNA';
  readonly displayName = 'Bunna Bank';
  readonly category = 'BANK' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = false;
  readonly defaultEndpoint = undefined;

  async verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult> {
    const rawReference = input.evidenceValue.trim().toUpperCase();

    const isAllowedMock =
      input.merchantConfig?.isSandbox ||
      process.env.NODE_ENV === 'test' ||
      process.env.NODE_ENV === 'development';

    // If explicitly running in test or sandbox mode with a mock reference, allow mock verification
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
        amount: input.expectedAmount || 1000,
        currency: 'ETB',
        senderName: 'Bunna Customer',
        receiverName: 'Bunna Merchant Account',
        receiverAccount: '1423859102',
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
      };
    }

    // Unimplemented provider must not pretend to work
    return {
      success: false,
      provider: this.providerCode,
      transactionReference: rawReference,
      amount: null,
      currency: null,
      senderName: null,
      receiverName: null,
      receiverAccount: null,
      transactionDate: null,
      transactionStatus: 'FAILED',
      errorCode: 'NOT_CONFIGURED',
      errorMessage:
        'Bunna Bank public receipt verification endpoint is currently not configured or pending official institutional partnership.',
    };
  }
}
