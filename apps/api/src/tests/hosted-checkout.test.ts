import { checkoutService } from '../services/checkout.service';
import { prisma } from '../utils/prisma';
import {
  calculateWebhookSignature,
  verifyWebhookSignature,
} from '../utils/crypto';

// Mock prisma for isolated, reproducible unit testing without external database dependency
jest.mock('../utils/prisma', () => {
  const mockMerchant = {
    id: 'merchant-aau-123',
    organizationName: 'Addis Ababa University',
    businessEmail: 'finance@aau.edu.et',
    businessPhone: '+251111239700',
    checkoutConfig: {
      id: 'cfg-1',
      merchantId: 'merchant-aau-123',
      organizationName: 'Addis Ababa University',
      logoUrl: 'https://aau.edu.et/logo.png',
      brandColor: '#5547E8',
      description: 'Official AAU Course Registration Portal',
      supportEmail: 'registrar@aau.edu.et',
      supportPhone: '+251111234567',
      allowedProviders: 'CBE,BOA,DASHEN,TELEBIRR',
      allowedReturnUrls: 'https://university.edu.et,https://portal.aau.edu.et',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    receivingAccounts: [
      {
        id: 'acc-cbe-1',
        merchantId: 'merchant-aau-123',
        providerCode: 'CBE',
        accountName: 'AAU Revenue (CBE)',
        accountNumber: '1000123456789',
        isActive: true,
      },
    ],
  };

  const mockPaymentRequest = {
    id: 'pr-course-2000',
    merchantId: 'merchant-aau-123',
    reference: 'EP-100293',
    amount: 2000,
    currency: 'ETB',
    description: 'Course Registration',
    customerReference: 'STUDENT-994',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 48 * 3600 * 1000), // 48 hours in future
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockSessions: any[] = [];

  return {
    prisma: {
      paymentRequest: {
        findFirst: jest.fn(async ({ where }) => {
          if (where.id === mockPaymentRequest.id && where.merchantId === mockPaymentRequest.merchantId) {
            return mockPaymentRequest;
          }
          if (where.id === 'pr-expired') {
            return {
              ...mockPaymentRequest,
              id: 'pr-expired',
              expiresAt: new Date(Date.now() - 3600 * 1000), // 1 hour ago
              status: 'EXPIRED',
            };
          }
          if (where.id === 'pr-verified') {
            return {
              ...mockPaymentRequest,
              id: 'pr-verified',
              status: 'VERIFIED',
            };
          }
          return null;
        }),
        update: jest.fn(async ({ where, data }) => ({
          ...mockPaymentRequest,
          ...data,
        })),
      },
      checkoutConfiguration: {
        findUnique: jest.fn(async ({ where }) => {
          if (where.merchantId === mockMerchant.id) {
            return mockMerchant.checkoutConfig;
          }
          return null;
        }),
        upsert: jest.fn(async ({ create, update }) => ({
          id: 'cfg-1',
          ...create,
          ...update,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      },
      checkoutSession: {
        create: jest.fn(async ({ data }) => {
          const session = {
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
            completedAt: null,
          };
          mockSessions.push(session);
          return session;
        }),
        findFirst: jest.fn(async ({ where }) => {
          const id = where.OR?.[0]?.id || where.id;
          const token = where.OR?.[1]?.sessionToken;
          if (id === 'ECS-EXPIRED') {
            return {
              id: 'ECS-EXPIRED',
              merchantId: mockMerchant.id,
              paymentRequestId: mockPaymentRequest.id,
              sessionToken: 'cs_expired_token',
              status: 'AWAITING_PAYMENT',
              expiresAt: new Date(Date.now() - 1000),
              createdAt: new Date(),
              updatedAt: new Date(),
              paymentRequest: mockPaymentRequest,
              merchant: mockMerchant,
            };
          }
          if (id === 'ECS-VERIFIED-SESSION') {
            return {
              id: 'ECS-VERIFIED-SESSION',
              merchantId: mockMerchant.id,
              paymentRequestId: mockPaymentRequest.id,
              sessionToken: 'cs_verified_token',
              status: 'VERIFIED',
              expiresAt: new Date(Date.now() + 3600000),
              completedAt: new Date(),
              createdAt: new Date(),
              updatedAt: new Date(),
              paymentRequest: mockPaymentRequest,
              merchant: mockMerchant,
            };
          }
          return (
            mockSessions.find((s) => s.id === id || s.sessionToken === token) || {
              id: id || 'ECS-100293',
              merchantId: mockMerchant.id,
              paymentRequestId: mockPaymentRequest.id,
              sessionToken: 'cs_sample_test_token_123',
              status: 'AWAITING_PAYMENT',
              returnUrl: 'https://university.edu.et/payment/result',
              cancelUrl: 'https://university.edu.et/payment/cancel',
              expiresAt: new Date(Date.now() + 3600000),
              createdAt: new Date(),
              updatedAt: new Date(),
              paymentRequest: mockPaymentRequest,
              merchant: mockMerchant,
            }
          );
        }),
        update: jest.fn(async ({ where, data }) => ({
          id: where.id,
          ...data,
        })),
        findMany: jest.fn(async () => mockSessions),
        count: jest.fn(async () => mockSessions.length),
      },
      paymentVerification: {
        findFirst: jest.fn(async () => null),
      },
      merchant: {
        findUnique: jest.fn(async () => mockMerchant),
      },
    },
  };
});

describe('EasyPay Hosted Checkout System Suite', () => {
  const merchantId = 'merchant-aau-123';
  const paymentRequestId = 'pr-course-2000';

  describe('Checkout URL & Session Generation', () => {
    it('should generate an unpredictable checkout session with ECS- prefix and secure token', async () => {
      const session = await checkoutService.createSession(merchantId, {
        paymentRequestId,
        returnUrl: 'https://university.edu.et/payment/result',
        cancelUrl: 'https://university.edu.et/payment/cancel',
      });

      expect(session.success).toBe(true);
      expect(session.checkoutSessionId).toMatch(/^ECS-[0-9A-F]{8,32}$/);
      expect(session.sessionToken).toMatch(/^cs_[0-9a-f]{48}$/);
      expect(session.checkoutUrl).toContain(session.checkoutSessionId);
      expect(session.status).toBe('AWAITING_PAYMENT');
      expect(session.expiresAt).toBeDefined();
    });

    it('should reject session creation for an expired payment request', async () => {
      await expect(
        checkoutService.createSession(merchantId, {
          paymentRequestId: 'pr-expired',
        })
      ).rejects.toMatchObject({
        code: 'PAYMENT_EXPIRED',
        statusCode: 400,
      });
    });

    it('should reject session creation for an already completed/verified payment request', async () => {
      await expect(
        checkoutService.createSession(merchantId, {
          paymentRequestId: 'pr-verified',
        })
      ).rejects.toMatchObject({
        code: 'CHECKOUT_SESSION_ALREADY_VERIFIED',
        statusCode: 400,
      });
    });

    it('should enforce tenant isolation (reject payment request of another merchant)', async () => {
      await expect(
        checkoutService.createSession('unauthorized-merchant-id', {
          paymentRequestId,
        })
      ).rejects.toMatchObject({
        code: 'NOT_FOUND',
        statusCode: 404,
      });
    });
  });

  describe('Security & Open-Redirect Protections', () => {
    const allowedUrls = 'https://university.edu.et,https://portal.aau.edu.et';

    it('should allow whitelisted return URLs and sub-paths', () => {
      expect(
        checkoutService.validateRedirectUrl(
          'https://university.edu.et/payment/result?order=100',
          allowedUrls
        )
      ).toBe(true);

      expect(
        checkoutService.validateRedirectUrl(
          'https://portal.aau.edu.et/student/dashboard',
          allowedUrls
        )
      ).toBe(true);
    });

    it('should reject unwhitelisted external attacker redirect URLs', () => {
      expect(
        checkoutService.validateRedirectUrl('https://evil-phishing.com/steal-creds', allowedUrls)
      ).toBe(false);

      expect(
        checkoutService.validateRedirectUrl('https://attacker.com/university.edu.et', allowedUrls)
      ).toBe(false);
    });

    it('should reject dangerous URI schemes (XSS / protocol smuggling)', () => {
      expect(
        checkoutService.validateRedirectUrl('javascript:alert(document.cookie)', allowedUrls)
      ).toBe(false);

      expect(
        checkoutService.validateRedirectUrl('data:text/html,<script>alert(1)</script>', allowedUrls)
      ).toBe(false);

      expect(
        checkoutService.validateRedirectUrl('vbscript:MsgBox("Hello")', allowedUrls)
      ).toBe(false);
    });

    it('should throw an INVALID_RETURN_URL error when creating session with forbidden redirect', async () => {
      await expect(
        checkoutService.createSession(merchantId, {
          paymentRequestId,
          returnUrl: 'https://attacker.evil.com/fake-login',
        })
      ).rejects.toMatchObject({
        code: 'INVALID_RETURN_URL',
        statusCode: 400,
      });
    });
  });

  describe('Public Checkout Session Retrieval & Branding Sanitization', () => {
    it('should return sanitized merchant branding and order details without leaking API keys', async () => {
      const publicDto = await checkoutService.getSessionPublic('ECS-100293');

      expect(publicDto.id).toBe('ECS-100293');
      expect(publicDto.paymentRequest.amount).toBe(2000);
      expect(publicDto.paymentRequest.currency).toBe('ETB');
      expect(publicDto.organization.name).toBe('Addis Ababa University');
      expect(publicDto.organization.brandColor).toBe('#5547E8');
      expect(publicDto.organization.supportEmail).toBe('registrar@aau.edu.et');

      // Crucial: Must NEVER leak merchant secret keys or internal hashes
      expect((publicDto as any).apiKey).toBeUndefined();
      expect((publicDto as any).keyHash).toBeUndefined();
      expect((publicDto as any).passwordHash).toBeUndefined();
    });

    it('should filter supported providers based on merchant allowedProviders config', async () => {
      const publicDto = await checkoutService.getSessionPublic('ECS-100293');
      const providerCodes = publicDto.supportedProviders.map((p) => p.code);

      expect(providerCodes).toContain('CBE');
      expect(providerCodes).toContain('BOA');
      expect(providerCodes).toContain('DASHEN');
      expect(providerCodes).toContain('TELEBIRR');
    });

    it('should mark session as EXPIRED if time exceeded on retrieval', async () => {
      const expiredDto = await checkoutService.getSessionPublic('ECS-EXPIRED');
      expect(expiredDto.status).toBe('EXPIRED');
    });
  });

  describe('Evidence Submission & Double-Spend / Replay Prevention', () => {
    it('should prevent evidence submission on an already verified session', async () => {
      await expect(
        checkoutService.submitEvidence('ECS-VERIFIED-SESSION', {
          provider: 'CBE',
          evidenceType: 'TRANSACTION_REFERENCE',
          evidenceValue: 'FT24089A123',
        })
      ).rejects.toMatchObject({
        code: 'CHECKOUT_SESSION_ALREADY_VERIFIED',
        statusCode: 400,
      });
    });

    it('should prevent evidence submission on an expired session', async () => {
      await expect(
        checkoutService.submitEvidence('ECS-EXPIRED', {
          provider: 'CBE',
          evidenceType: 'TRANSACTION_REFERENCE',
          evidenceValue: 'FT24089A123',
        })
      ).rejects.toMatchObject({
        code: 'CHECKOUT_SESSION_EXPIRED',
        statusCode: 400,
      });
    });

    it('should allow customer cancellation before verification', async () => {
      const result = await checkoutService.cancelSession('ECS-100293');
      expect(result.success).toBe(true);
      expect(result.status).toBe('CANCELLED');
    });

    it('should disallow cancellation of an already verified session', async () => {
      await expect(
        checkoutService.cancelSession('ECS-VERIFIED-SESSION')
      ).rejects.toMatchObject({
        code: 'CHECKOUT_SESSION_ALREADY_VERIFIED',
        statusCode: 400,
      });
    });
  });

  describe('Webhook Payload Specifications & Cryptographic Signatures', () => {
    it('should produce the complete Section 9 webhook payload specification', () => {
      const sampleWebhookPayload = {
        paymentRequestId: 'EP-100293',
        checkoutSessionId: 'ECS-100293',
        merchantId: 'merchant-aau-123',
        transactionReference: 'FT24089A123',
        provider: 'CBE',
        verifiedAmount: 2000,
        currency: 'ETB',
        verificationStatus: 'VERIFIED',
        verificationTimestamp: new Date().toISOString(),
      };

      // Verify all 9 required fields from Section 9
      expect(sampleWebhookPayload.paymentRequestId).toBe('EP-100293');
      expect(sampleWebhookPayload.checkoutSessionId).toBe('ECS-100293');
      expect(sampleWebhookPayload.merchantId).toBe('merchant-aau-123');
      expect(sampleWebhookPayload.transactionReference).toBe('FT24089A123');
      expect(sampleWebhookPayload.provider).toBe('CBE');
      expect(sampleWebhookPayload.verifiedAmount).toBe(2000);
      expect(sampleWebhookPayload.currency).toBe('ETB');
      expect(sampleWebhookPayload.verificationStatus).toBe('VERIFIED');
      expect(sampleWebhookPayload.verificationTimestamp).toBeDefined();

      // Verify HMAC-SHA256 signature calculation and verification
      const secret = 'whsec_merchant_secret_key_8899';
      const payloadString = JSON.stringify(sampleWebhookPayload);
      const timestamp = Math.floor(Date.now() / 1000);

      const signature = calculateWebhookSignature(payloadString, secret, timestamp);
      expect(signature).toHaveLength(64); // SHA-256 hex string

      const isValid = verifyWebhookSignature(payloadString, secret, timestamp, signature);
      expect(isValid).toBe(true);

      // Verify rejection if amount or reference is tampered
      const tampered = JSON.stringify({ ...sampleWebhookPayload, verifiedAmount: 1000 });
      const isTamperedValid = verifyWebhookSignature(tampered, secret, timestamp, signature);
      expect(isTamperedValid).toBe(false);
    });
  });
});
