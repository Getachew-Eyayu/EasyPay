import { z } from 'zod';

// Authentication Schemas
export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  organizationName: z.string().min(2, 'Organization name must be at least 2 characters'),
  businessPhone: z.string().min(7, 'Valid business phone is required'),
  businessCategory: z.string().min(2, 'Business category is required'),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// Payment Request Schemas
export const createPaymentRequestSchema = z.object({
  externalId: z.string().min(1).max(100).optional(),
  reference: z.string().min(1).max(100).optional(),
  amount: z.number().positive('Amount must be greater than zero'),
  currency: z.string().default('ETB'),
  description: z.string().optional(),
  customerReference: z.string().optional(),
  expiresAt: z.string().optional(),
  expires_in_hours: z.number().int().positive().optional(),
  metadata: z.record(z.any()).optional(),
}).refine((data) => data.externalId || data.reference, {
  message: 'Either externalId or reference is required',
  path: ['externalId'],
});

// Payment Verification Schema
export const submitPaymentVerificationSchema = z.object({
  paymentRequestId: z.string().min(1, 'paymentRequestId is required'),
  provider: z.enum([
    'CBE',
    'CBEBIRR',
    'BOA',
    'DASHEN',
    'AWASH',
    'WEGAGEN',
    'TELEBIRR',
    'MPESA',
    'EBIRR',
    'ZEMEN',
    'ZAMZAM',
    'SIINQEE',
    'BUNNA',
  ]),
  evidenceType: z.enum(['TRANSACTION_REFERENCE', 'RECEIPT_URL', 'RECEIPT_UPLOAD']),
  transactionReference: z.string().optional(),
  receiptUrl: z.string().optional(),
  evidenceValue: z.string().optional(),
  payerPhone: z.string().optional(),
  extraFields: z.record(z.any()).optional(),
}).refine(
  (data) =>
    data.evidenceValue ||
    data.transactionReference ||
    data.receiptUrl ||
    data.evidenceType === 'RECEIPT_UPLOAD',
  {
    message: 'Either transactionReference, receiptUrl, or evidenceValue is required',
    path: ['evidenceValue'],
  }
);

export const resolveVerificationReviewSchema = z.object({
  notes: z.string().max(500).optional(),
  transactionReference: z.string().min(2).max(100).optional(),
  amount: z.number().positive().optional(),
});

// Merchant Receiving Account Schema
export const createReceivingAccountSchema = z.object({
  providerCode: z.string().min(2, 'Provider code is required'),
  accountName: z.string().min(2, 'Account holder name is required'),
  accountNumber: z.string().min(4, 'Account number is required'),
  accountIdentifier: z.string().optional(),
  isDefault: z.boolean().optional(),
});

// Provider Configuration Schema
export const updateProviderConfigSchema = z.object({
  isEnabled: z.boolean().optional(),
  customEndpoint: z.string().url('Invalid endpoint URL').optional().or(z.literal('')),
  timeoutMs: z.number().int().min(1000).max(60000).optional(),
});

const BLOCKED_WEBHOOK_HOSTS = [
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^localhost$/i,
  /^::1$/,
];

// Webhook Schemas
export const createWebhookEndpointSchema = z.object({
  url: z.string().url('Invalid webhook URL').refine((val) => {
    try {
      const parsed = new URL(val);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      if (process.env.NODE_ENV === 'production') {
        if (parsed.protocol !== 'https:') return false;
        for (const pattern of BLOCKED_WEBHOOK_HOSTS) {
          if (pattern.test(parsed.hostname)) return false;
        }
      }
      return true;
    } catch {
      return false;
    }
  }, {
    message: 'Webhook URL must be a valid HTTPS URL and cannot target internal/private network addresses in production.',
  }),
  description: z.string().optional(),
  events: z.array(z.string()).min(1, 'At least one event must be selected'),
});

// API Key Schemas
export const createApiKeySchema = z.object({
  name: z.string().min(2, 'Key name must be at least 2 characters').max(50),
  environment: z.enum(['SANDBOX', 'PRODUCTION']).default('SANDBOX'),
});

// Checkout Session Schemas
export const createCheckoutSessionSchema = z.object({
  paymentRequestId: z.string().min(1, 'paymentRequestId is required'),
  returnUrl: z.string().url('Invalid returnUrl').optional().or(z.literal('')),
  cancelUrl: z.string().url('Invalid cancelUrl').optional().or(z.literal('')),
});

export const submitCheckoutEvidenceSchema = z.object({
  provider: z.string().min(2, 'Provider is required'),
  evidenceType: z.enum(['TRANSACTION_REFERENCE', 'RECEIPT_URL', 'RECEIPT_UPLOAD']),
  evidenceValue: z.string().optional(),
  transactionReference: z.string().optional(),
  receiptUrl: z.string().optional(),
  extraFields: z.record(z.any()).optional(),
}).refine(
  (data) =>
    data.evidenceValue ||
    data.transactionReference ||
    data.receiptUrl ||
    data.evidenceType === 'RECEIPT_UPLOAD',
  {
    message: 'Either transactionReference, receiptUrl, or evidenceValue is required',
    path: ['evidenceValue'],
  }
);

export const updateCheckoutConfigSchema = z.object({
  organizationName: z.string().min(1).max(100).optional(),
  logoUrl: z.string().url('Invalid logo URL').optional().or(z.literal('')),
  brandColor: z
    .string()
    .regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'brandColor must be a valid hex color code (e.g. #5547E8)')
    .optional(),
  description: z.string().max(500).optional(),
  supportEmail: z.string().email('Invalid support email').optional().or(z.literal('')),
  supportPhone: z.string().max(50).optional(),
  allowedProviders: z.array(z.string()).optional().or(z.string()),
  allowedReturnUrls: z.array(z.string()).optional().or(z.string()),
});
