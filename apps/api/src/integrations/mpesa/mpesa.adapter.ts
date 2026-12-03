import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';

export class MpesaPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'MPESA';
  readonly displayName = 'M-Pesa Ethiopia (Safaricom)';
  readonly category = 'MOBILE_MONEY' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly isGeoRestricted = true;
  readonly defaultEndpoint = 'https://receipt.safaricom.et';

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
        amount: input.expectedAmount || 850,
        currency: 'ETB',
        senderName: 'Safaricom Customer',
        receiverName: 'Merchant Safaricom Till',
        receiverAccount: '0711223344',
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
      };
    }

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
      errorCode: 'GEO_RESTRICTED',
      errorMessage:
        'Safaricom M-Pesa receipt verification requires connection from Ethiopian Safaricom IP ranges or authenticated API credentials.',
    };
  }
}
