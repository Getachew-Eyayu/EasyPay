import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';

export interface PaymentProviderAdapter {
  readonly providerCode: string;
  readonly displayName: string;
  readonly category: 'BANK' | 'MOBILE_MONEY';
  readonly supportedMethods: EvidenceType[];
  readonly isConfigured: boolean;
  readonly isGeoRestricted?: boolean;
  readonly defaultEndpoint?: string;

  /**
   * Performs transaction verification against the provider's endpoint or verified receipt data.
   */
  verifyTransaction(input: ProviderVerificationInput): Promise<ProviderVerificationResult>;

  /**
   * Safely extracts transaction reference or token from a provider's receipt-sharing URL.
   */
  extractReferenceFromUrl?(url: string): string | null;
}
