export type UserRole = 'ADMIN' | 'MERCHANT_OWNER' | 'MERCHANT_STAFF' | 'DEVELOPER';

export type PaymentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'VERIFIED'
  | 'UNVERIFIED'
  | 'REVIEW_REQUIRED'
  | 'FAILED'
  | 'EXPIRED'
  | 'CANCELLED';

export type VerificationStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'VERIFIED'
  | 'UNVERIFIED'
  | 'REVIEW_REQUIRED'
  | 'FAILED'
  | 'EXPIRED';

export type EvidenceType =
  | 'TRANSACTION_REFERENCE'
  | 'RECEIPT_URL'
  | 'RECEIPT_UPLOAD';

export type ProviderCode =
  | 'CBE'
  | 'CBEBIRR'
  | 'BOA'
  | 'DASHEN'
  | 'AWASH'
  | 'WEGAGEN'
  | 'TELEBIRR'
  | 'MPESA'
  | 'EBIRR'
  | 'ZEMEN'
  | 'ZAMZAM'
  | 'SIINQEE'
  | 'BUNNA';

export type ApiKeyEnvironment = 'SANDBOX' | 'PRODUCTION';

export type WebhookDeliveryStatus = 'PENDING' | 'SUCCESS' | 'FAILED';

export type WebhookEventType =
  | 'payment.verified'
  | 'payment.failed'
  | 'payment.review_required'
  | 'payment.expired'
  | 'verification.submitted';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

export interface ProviderVerificationInput {
  evidenceType: EvidenceType;
  evidenceValue: string; // raw reference, receipt url, or receipt file path
  expectedAmount?: number;
  expectedCurrency?: string;
  expectedReceiverAccount?: string;
  extraFields?: Record<string, any>;
  merchantConfig?: {
    customEndpoint?: string;
    timeoutMs?: number;
    isSandbox?: boolean;
    environment?: 'SANDBOX' | 'PRODUCTION';
    receivingAccounts?: Array<{
      accountNumber: string;
      accountName: string;
      accountIdentifier?: string;
    }>;
  };
}

export interface ProviderVerificationResult {
  success: boolean;
  provider: string;
  transactionReference: string | null;
  amount: number | null;
  currency: string | null;
  senderName: string | null;
  receiverName: string | null;
  receiverAccount: string | null;
  transactionDate: Date | null;
  transactionStatus: string | null; // COMPLETED, PENDING, FAILED, NOT_FOUND
  rawResponse?: unknown;
  errorCode?: string;
  errorMessage?: string;
  isMock?: boolean;
}

export interface PaymentMatchRuleResult {
  amountMatched: boolean;
  receiverMatched: boolean;
  dateMatched: boolean;
  statusMatched: boolean;
  confidenceScore: number;
  decision: 'APPROVED' | 'REJECTED' | 'REVIEW_REQUIRED';
  ruleDetails: {
    expectedAmount: number;
    actualAmount: number | null;
    expectedCurrency: string;
    actualCurrency: string | null;
    expectedReceiverAccount?: string;
    actualReceiverAccount: string | null;
    accountMatchMode: 'EXACT' | 'MASKED_SUFFIX' | 'UNVERIFIABLE';
    transactionDate: string | null;
    isFresh: boolean;
    isDuplicate: boolean;
    notes: string[];
  };
}

export interface WebhookEventPayload<T = any> {
  event: WebhookEventType;
  paymentId: string;
  merchantId: string;
  externalId: string;
  amount: number;
  currency: string;
  provider: string;
  transactionReference: string;
  status: PaymentStatus;
  verifiedAt?: string;
  failureReason?: string;
  data?: T;
}

export type CheckoutSessionStatus =
  | 'CREATED'
  | 'AWAITING_PAYMENT'
  | 'EVIDENCE_SUBMITTED'
  | 'VERIFYING'
  | 'VERIFIED'
  | 'UNVERIFIED'
  | 'REVIEW_REQUIRED'
  | 'EXPIRED'
  | 'CANCELLED';

export interface CreateCheckoutSessionInput {
  paymentRequestId: string;
  returnUrl?: string;
  cancelUrl?: string;
}

export interface CheckoutProviderField {
  id: string;
  name: string;
  label: string;
  type: 'text' | 'url' | 'file';
  placeholder?: string;
  required: boolean;
  helperText?: string;
  validationRegex?: string;
}

export interface CheckoutProviderPublicConfig {
  code: ProviderCode | string;
  name: string;
  category: 'BANK' | 'MOBILE_MONEY';
  supportedMethods: EvidenceType[];
  instructions: string;
  receivingAccount?: {
    accountNumber: string;
    accountName: string;
    accountIdentifier?: string;
  };
  fields: CheckoutProviderField[];
}

export interface CheckoutSessionPublicDto {
  id: string;
  checkoutSessionId: string;
  sessionToken: string;
  checkoutUrl: string;
  status: CheckoutSessionStatus;
  returnUrl?: string | null;
  cancelUrl?: string | null;
  expiresAt: string;
  completedAt?: string | null;
  createdAt: string;
  paymentRequest: {
    id: string;
    reference: string;
    amount: number;
    currency: string;
    description?: string | null;
    customerReference?: string | null;
    status: PaymentStatus | string;
    expiresAt: string;
  };
  organization: {
    merchantId: string;
    name: string;
    logoUrl?: string | null;
    brandColor: string;
    description?: string | null;
    supportEmail?: string | null;
    supportPhone?: string | null;
  };
  supportedProviders: CheckoutProviderPublicConfig[];
  verificationResult?: {
    verified: boolean;
    provider?: string;
    transactionReference?: string;
    verifiedAmount?: number;
    verifiedAt?: string;
    message?: string;
    notes?: string[];
  };
}

export interface CheckoutConfigurationDto {
  id?: string;
  merchantId: string;
  organizationName?: string | null;
  logoUrl?: string | null;
  brandColor: string;
  description?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  allowedProviders?: string[] | null;
  allowedReturnUrls?: string[] | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubmitCheckoutEvidenceInput {
  provider: string;
  evidenceType: EvidenceType;
  evidenceValue: string;
  transactionReference?: string;
  receiptUrl?: string;
  extraFields?: Record<string, any>;
}
