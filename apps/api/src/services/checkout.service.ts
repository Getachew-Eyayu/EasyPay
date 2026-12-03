import crypto from 'crypto';
import { prisma } from '../utils/prisma';
import { config } from '../config';
import { paymentVerificationService } from './payment-verification.service';
import { webhookService } from './webhook.service';
import {
  CHECKOUT_PROVIDER_CONFIGS,
  DEFAULT_CHECKOUT_CONFIG,
  ERROR_CODES,
  EvidenceType,
  CreateCheckoutSessionInput,
  SubmitCheckoutEvidenceInput,
  CheckoutSessionPublicDto,
  CheckoutConfigurationDto,
  CheckoutProviderPublicConfig,
} from '@easypay/shared';

export class CheckoutService {
  /**
   * Helper to validate returnUrl and cancelUrl to protect against Open Redirect vulnerabilities
   */
  public validateRedirectUrl(url: string | undefined | null, allowedUrlsRaw?: string | null): boolean {
    if (!url || url.trim() === '') return true;

    const trimmed = url.trim();

    // Reject dangerous URI schemes
    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('vbscript:') ||
      lower.startsWith('file:')
    ) {
      return false;
    }

    // Must be a valid absolute HTTP or HTTPS URL or relative path
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      // If it's a relative path starting with '/', allow it
      return trimmed.startsWith('/');
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    // If allowed URLs are configured, ensure domain or prefix matches
    if (allowedUrlsRaw && allowedUrlsRaw.trim() !== '') {
      let allowedList: string[] = [];
      try {
        if (allowedUrlsRaw.startsWith('[')) {
          allowedList = JSON.parse(allowedUrlsRaw);
        } else {
          allowedList = allowedUrlsRaw.split(',').map((u) => u.trim());
        }
      } catch {
        allowedList = allowedUrlsRaw.split(',').map((u) => u.trim());
      }

      const activeAllowed = allowedList.filter((u) => u.length > 0);
      if (activeAllowed.length > 0) {
        return activeAllowed.some((allowed) => {
          try {
            const allowedParsed = new URL(allowed);
            return (
              parsed.origin.toLowerCase() === allowedParsed.origin.toLowerCase() &&
              parsed.pathname.startsWith(allowedParsed.pathname)
            );
          } catch {
            // Direct domain / string match
            return (
              parsed.hostname.toLowerCase() === allowed.toLowerCase() ||
              parsed.hostname.toLowerCase().endsWith('.' + allowed.toLowerCase())
            );
          }
        });
      }
    }

    return true;
  }

  /**
   * Create a new hosted checkout session linked to a merchant's payment request.
   */
  public async createSession(merchantId: string, input: CreateCheckoutSessionInput) {
    const { paymentRequestId, returnUrl, cancelUrl } = input;

    // 1. Verify Payment Request existence and tenant isolation
    const paymentRequest = await prisma.paymentRequest.findFirst({
      where: {
        id: paymentRequestId,
        merchantId,
      },
    });

    if (!paymentRequest) {
      throw {
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: `Payment request with ID "${paymentRequestId}" not found for this merchant.`,
      };
    }

    // 2. Enforce expiration checks
    if (new Date() > paymentRequest.expiresAt) {
      if (paymentRequest.status !== 'EXPIRED') {
        await prisma.paymentRequest.update({
          where: { id: paymentRequest.id },
          data: { status: 'EXPIRED' },
        });
      }
      throw {
        statusCode: 400,
        code: ERROR_CODES.PAYMENT_EXPIRED,
        message: 'This payment request has already expired.',
      };
    }

    // 3. Prevent duplicate checkout sessions if already verified
    if (paymentRequest.status === 'VERIFIED') {
      throw {
        statusCode: 400,
        code: ERROR_CODES.CHECKOUT_SESSION_ALREADY_VERIFIED,
        message: 'This payment request is already verified and completed.',
      };
    }

    // 4. Retrieve Merchant Checkout Configuration for URL security validation
    const checkoutConfig = await prisma.checkoutConfiguration.findUnique({
      where: { merchantId },
    });

    // Validate Return and Cancel URLs against open redirect whitelist
    if (returnUrl && !this.validateRedirectUrl(returnUrl, checkoutConfig?.allowedReturnUrls)) {
      throw {
        statusCode: 400,
        code: ERROR_CODES.INVALID_RETURN_URL,
        message: `The returnUrl "${returnUrl}" is not allowed under the merchant's security configuration.`,
      };
    }

    if (cancelUrl && !this.validateRedirectUrl(cancelUrl, checkoutConfig?.allowedReturnUrls)) {
      throw {
        statusCode: 400,
        code: ERROR_CODES.INVALID_RETURN_URL,
        message: `The cancelUrl "${cancelUrl}" is not allowed under the merchant's security configuration.`,
      };
    }

    // 5. Generate unpredictable session IDs & session tokens (high entropy)
    const sessionId = `ECS-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
    const sessionToken = `cs_${crypto.randomBytes(24).toString('hex')}`;

    // Expiration: minimum of payment request expiration or 1 hour session TTL
    const defaultTtlMs = DEFAULT_CHECKOUT_CONFIG.sessionTtlMinutes * 60 * 1000;
    const expiresAt = new Date(Math.min(Date.now() + defaultTtlMs, paymentRequest.expiresAt.getTime()));

    // 6. Persist CheckoutSession
    const checkoutSession = await prisma.checkoutSession.create({
      data: {
        id: sessionId,
        merchantId,
        paymentRequestId: paymentRequest.id,
        sessionToken,
        status: 'AWAITING_PAYMENT',
        returnUrl: returnUrl || null,
        cancelUrl: cancelUrl || null,
        expiresAt,
      },
    });

    const checkoutUrl = `${config.webBaseUrl}/pay/${checkoutSession.id}`;

    return {
      success: true,
      checkoutSessionId: checkoutSession.id,
      sessionToken: checkoutSession.sessionToken,
      checkoutUrl,
      status: checkoutSession.status,
      expiresAt: checkoutSession.expiresAt,
    };
  }

  /**
   * Retrieve a public-facing sanitized checkout session representation for the customer page.
   * Safe to call without privileged merchant API credentials.
   */
  public async getSessionPublic(identifier: string): Promise<CheckoutSessionPublicDto> {
    const session = await prisma.checkoutSession.findFirst({
      where: {
        OR: [{ id: identifier }, { sessionToken: identifier }],
      },
      include: {
        paymentRequest: true,
        merchant: {
          include: {
            checkoutConfig: true,
            receivingAccounts: {
              where: { isActive: true },
            },
          },
        },
      },
    });

    if (!session) {
      throw {
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: `Checkout session "${identifier}" not found.`,
      };
    }

    // Check expiration
    if (new Date() > session.expiresAt && session.status === 'AWAITING_PAYMENT') {
      await prisma.checkoutSession.update({
        where: { id: session.id },
        data: { status: 'EXPIRED' },
      });
      session.status = 'EXPIRED';
    }

    const { merchant, paymentRequest, checkoutConfig } = {
      merchant: session.merchant,
      paymentRequest: session.paymentRequest,
      checkoutConfig: session.merchant.checkoutConfig,
    };

    // Filter and build supported providers
    let allowedProviderCodes: string[] = DEFAULT_CHECKOUT_CONFIG.defaultAllowedProviders;
    if (checkoutConfig?.allowedProviders && checkoutConfig.allowedProviders.trim() !== '') {
      try {
        if (checkoutConfig.allowedProviders.startsWith('[')) {
          allowedProviderCodes = JSON.parse(checkoutConfig.allowedProviders);
        } else {
          allowedProviderCodes = checkoutConfig.allowedProviders.split(',').map((p) => p.trim());
        }
      } catch {
        allowedProviderCodes = checkoutConfig.allowedProviders.split(',').map((p) => p.trim());
      }
    }

    const supportedProviders: CheckoutProviderPublicConfig[] = CHECKOUT_PROVIDER_CONFIGS.filter(
      (prov) => allowedProviderCodes.includes(prov.code)
    ).map((prov) => {
      // Match receiving account for this provider
      const recAcc = merchant.receivingAccounts.find(
        (acc) => acc.providerCode.toUpperCase() === prov.code.toUpperCase()
      );

      return {
        code: prov.code,
        name: prov.name,
        category: prov.category,
        supportedMethods: prov.supportedMethods as EvidenceType[],
        instructions: prov.instructions,
        receivingAccount: recAcc
          ? {
              accountNumber: recAcc.accountNumber,
              accountName: recAcc.accountName,
              accountIdentifier: recAcc.accountIdentifier || undefined,
            }
          : undefined,
        fields: prov.fields,
      };
    });

    // Retrieve latest verification result if available
    let verificationResult: CheckoutSessionPublicDto['verificationResult'] = undefined;
    const latestVerification = await prisma.paymentVerification.findFirst({
      where: { paymentRequestId: paymentRequest.id },
      orderBy: { createdAt: 'desc' },
      include: { transaction: true },
    });

    if (latestVerification) {
      verificationResult = {
        verified: latestVerification.status === 'VERIFIED',
        provider: latestVerification.providerCode,
        transactionReference:
          latestVerification.transaction?.transactionReference || latestVerification.evidenceValue,
        verifiedAmount: latestVerification.transaction?.amount
          ? Number(latestVerification.transaction.amount)
          : Number(paymentRequest.amount),
        verifiedAt: latestVerification.verifiedAt ? latestVerification.verifiedAt.toISOString() : undefined,
        message: latestVerification.failureReason || undefined,
      };
    }

    const checkoutUrl = `${config.webBaseUrl}/pay/${session.id}`;

    return {
      id: session.id,
      checkoutSessionId: session.id,
      sessionToken: session.sessionToken,
      checkoutUrl,
      status: session.status as any,
      returnUrl: session.returnUrl,
      cancelUrl: session.cancelUrl,
      expiresAt: session.expiresAt.toISOString(),
      completedAt: session.completedAt ? session.completedAt.toISOString() : null,
      createdAt: session.createdAt.toISOString(),
      paymentRequest: {
        id: paymentRequest.id,
        reference: paymentRequest.reference,
        amount: Number(paymentRequest.amount),
        currency: paymentRequest.currency,
        description: paymentRequest.description,
        customerReference: paymentRequest.customerReference,
        status: paymentRequest.status,
        expiresAt: paymentRequest.expiresAt.toISOString(),
      },
      organization: {
        merchantId: merchant.id,
        name: checkoutConfig?.organizationName || merchant.organizationName,
        logoUrl: checkoutConfig?.logoUrl || null,
        brandColor: checkoutConfig?.brandColor || DEFAULT_CHECKOUT_CONFIG.brandColor,
        description: checkoutConfig?.description || null,
        supportEmail: checkoutConfig?.supportEmail || merchant.businessEmail,
        supportPhone: checkoutConfig?.supportPhone || merchant.businessPhone,
      },
      supportedProviders,
      verificationResult,
    };
  }

  /**
   * Submit payment evidence from customer checkout page and trigger EasyPay verification engine.
   */
  public async submitEvidence(
    identifier: string,
    input: SubmitCheckoutEvidenceInput,
    receiptFile?: Express.Multer.File
  ) {
    const session = await prisma.checkoutSession.findFirst({
      where: {
        OR: [{ id: identifier }, { sessionToken: identifier }],
      },
      include: {
        paymentRequest: true,
      },
    });

    if (!session) {
      throw {
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: `Checkout session "${identifier}" not found.`,
      };
    }

    // 1. Session state protections
    if (session.status === 'VERIFIED') {
      throw {
        statusCode: 400,
        code: ERROR_CODES.CHECKOUT_SESSION_ALREADY_VERIFIED,
        message: 'This payment session has already been verified and completed.',
      };
    }

    if (session.status === 'EXPIRED' || new Date() > session.expiresAt) {
      if (session.status !== 'EXPIRED') {
        await prisma.checkoutSession.update({
          where: { id: session.id },
          data: { status: 'EXPIRED' },
        });
      }
      throw {
        statusCode: 400,
        code: ERROR_CODES.CHECKOUT_SESSION_EXPIRED,
        message: 'This checkout session has expired.',
      };
    }

    if (session.status === 'CANCELLED') {
      throw {
        statusCode: 400,
        code: ERROR_CODES.CHECKOUT_SESSION_CANCELLED,
        message: 'This checkout session was cancelled.',
      };
    }

    // 2. Determine evidence type and value
    let evidenceType: EvidenceType = input.evidenceType;
    let evidenceValue = (input.evidenceValue || input.transactionReference || input.receiptUrl)?.trim() || '';

    if (receiptFile) {
      evidenceType = 'RECEIPT_UPLOAD';
      evidenceValue = receiptFile.path;
    }

    if (!evidenceValue) {
      throw {
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Payment evidence value (transaction reference, receipt URL, or receipt upload) is required.',
      };
    }

    // 3. Update session status to EVIDENCE_SUBMITTED -> VERIFYING
    await prisma.checkoutSession.update({
      where: { id: session.id },
      data: { status: 'VERIFYING' },
    });

    // 4. Delegate to the core EasyPay Verification Engine
    let verificationResult: any;
    try {
      verificationResult = await paymentVerificationService.verifyPayment(session.merchantId, {
        paymentRequestId: session.paymentRequestId,
        provider: input.provider,
        evidenceType,
        evidenceValue,
        extraFields: input.extraFields,
      });
    } catch (err: any) {
      // Revert status to UNVERIFIED if unexpected provider adapter error occurred
      await prisma.checkoutSession.update({
        where: { id: session.id },
        data: { status: 'UNVERIFIED' },
      });
      throw err;
    }

    // 5. Update checkout session status according to verification outcome
    const newStatus =
      verificationResult.status === 'VERIFIED'
        ? 'VERIFIED'
        : verificationResult.status === 'REVIEW_REQUIRED'
        ? 'REVIEW_REQUIRED'
        : 'UNVERIFIED';

    const completedAt = newStatus === 'VERIFIED' ? new Date() : null;

    const updatedSession = await prisma.checkoutSession.update({
      where: { id: session.id },
      data: {
        status: newStatus,
        completedAt,
      },
    });

    // 6. Deliver Webhook with complete required fields from Section 9
    const verifiedTimestamp = verificationResult.verifiedAt
      ? new Date(verificationResult.verifiedAt).toISOString()
      : new Date().toISOString();

    const webhookPayload = {
      event: (newStatus === 'VERIFIED'
        ? 'payment.verified'
        : newStatus === 'REVIEW_REQUIRED'
        ? 'payment.review_required'
        : 'payment.failed') as any,
      paymentId: session.paymentRequestId,
      paymentRequestId: session.paymentRequestId,
      checkoutSessionId: session.id,
      merchantId: session.merchantId,
      externalId: session.paymentRequest.reference,
      transactionReference:
        verificationResult.transactionReference || evidenceValue || 'REF_PENDING',
      provider: input.provider.toUpperCase(),
      verifiedAmount: verificationResult.amount || Number(session.paymentRequest.amount),
      amount: verificationResult.amount || Number(session.paymentRequest.amount),
      currency: session.paymentRequest.currency,
      verificationStatus: newStatus,
      status: newStatus as any,
      verificationTimestamp: verifiedTimestamp,
      verifiedAt: verifiedTimestamp,
      failureReason: verificationResult.notes?.join('; ') || undefined,
      data: {
        checkoutSessionId: session.id,
        returnUrl: session.returnUrl,
        notes: verificationResult.notes,
        isMock: verificationResult.isMock,
      },
    };

    // Dispatch asynchronous signed webhook with retry capability
    webhookService.dispatchWebhookEvent(session.merchantId, webhookPayload).catch((e) => {
      console.error('[CheckoutService] Webhook dispatch error:', e);
    });

    return {
      success: verificationResult.success,
      checkoutSessionId: updatedSession.id,
      status: updatedSession.status,
      completedAt: updatedSession.completedAt,
      returnUrl: updatedSession.returnUrl,
      verificationResult: {
        verified: verificationResult.success,
        provider: input.provider.toUpperCase(),
        transactionReference: verificationResult.transactionReference,
        verifiedAmount: verificationResult.amount,
        verifiedAt: verificationResult.verifiedAt,
        status: newStatus,
        notes: verificationResult.notes,
        isMock: verificationResult.isMock,
      },
    };
  }

  /**
   * Quick status check for client polling
   */
  public async getSessionStatus(identifier: string) {
    const session = await prisma.checkoutSession.findFirst({
      where: {
        OR: [{ id: identifier }, { sessionToken: identifier }],
      },
      include: {
        paymentRequest: true,
      },
    });

    if (!session) {
      throw {
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Checkout session not found.',
      };
    }

    return {
      success: true,
      checkoutSessionId: session.id,
      status: session.status,
      returnUrl: session.returnUrl,
      cancelUrl: session.cancelUrl,
      expiresAt: session.expiresAt,
      completedAt: session.completedAt,
    };
  }

  /**
   * Cancel a pending checkout session
   */
  public async cancelSession(identifier: string, sessionToken?: string) {
    const session = await prisma.checkoutSession.findFirst({
      where: {
        OR: [{ id: identifier }, { sessionToken: identifier }],
      },
    });

    if (!session) {
      throw {
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Checkout session not found.',
      };
    }

    if (sessionToken && sessionToken !== session.sessionToken) {
      throw {
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: 'Invalid session token provided for cancellation.',
      };
    }

    if (session.status === 'VERIFIED') {
      throw {
        statusCode: 400,
        code: ERROR_CODES.CHECKOUT_SESSION_ALREADY_VERIFIED,
        message: 'Cannot cancel an already verified checkout session.',
      };
    }

    const updated = await prisma.checkoutSession.update({
      where: { id: session.id },
      data: { status: 'CANCELLED' },
    });

    return {
      success: true,
      checkoutSessionId: updated.id,
      status: updated.status,
      cancelUrl: updated.cancelUrl,
    };
  }

  /**
   * Get or initialize Merchant Checkout Configuration
   */
  public async getMerchantCheckoutConfig(merchantId: string): Promise<CheckoutConfigurationDto> {
    let configRecord = await prisma.checkoutConfiguration.findUnique({
      where: { merchantId },
    });

    if (!configRecord) {
      const merchant = await prisma.merchant.findUnique({
        where: { id: merchantId },
      });

      configRecord = await prisma.checkoutConfiguration.create({
        data: {
          merchantId,
          organizationName: merchant?.organizationName || 'My Organization',
          brandColor: DEFAULT_CHECKOUT_CONFIG.brandColor,
          allowedProviders: DEFAULT_CHECKOUT_CONFIG.defaultAllowedProviders.join(','),
        },
      });
    }

    let allowedProviders: string[] = DEFAULT_CHECKOUT_CONFIG.defaultAllowedProviders;
    if (configRecord.allowedProviders) {
      try {
        if (configRecord.allowedProviders.startsWith('[')) {
          allowedProviders = JSON.parse(configRecord.allowedProviders);
        } else {
          allowedProviders = configRecord.allowedProviders.split(',').map((p) => p.trim());
        }
      } catch {
        allowedProviders = configRecord.allowedProviders.split(',').map((p) => p.trim());
      }
    }

    let allowedReturnUrls: string[] = [];
    if (configRecord.allowedReturnUrls) {
      try {
        if (configRecord.allowedReturnUrls.startsWith('[')) {
          allowedReturnUrls = JSON.parse(configRecord.allowedReturnUrls);
        } else {
          allowedReturnUrls = configRecord.allowedReturnUrls.split(',').map((u) => u.trim());
        }
      } catch {
        allowedReturnUrls = configRecord.allowedReturnUrls.split(',').map((u) => u.trim());
      }
    }

    return {
      id: configRecord.id,
      merchantId: configRecord.merchantId,
      organizationName: configRecord.organizationName,
      logoUrl: configRecord.logoUrl,
      brandColor: configRecord.brandColor,
      description: configRecord.description,
      supportEmail: configRecord.supportEmail,
      supportPhone: configRecord.supportPhone,
      allowedProviders,
      allowedReturnUrls,
      createdAt: configRecord.createdAt.toISOString(),
      updatedAt: configRecord.updatedAt.toISOString(),
    };
  }

  /**
   * Update Merchant Checkout Configuration
   */
  public async updateMerchantCheckoutConfig(
    merchantId: string,
    input: Partial<CheckoutConfigurationDto>
  ): Promise<CheckoutConfigurationDto> {
    const allowedProvidersStr = Array.isArray(input.allowedProviders)
      ? input.allowedProviders.join(',')
      : typeof input.allowedProviders === 'string'
      ? input.allowedProviders
      : undefined;

    const allowedReturnUrlsStr = Array.isArray(input.allowedReturnUrls)
      ? input.allowedReturnUrls.join(',')
      : typeof input.allowedReturnUrls === 'string'
      ? input.allowedReturnUrls
      : undefined;

    const updated = await prisma.checkoutConfiguration.upsert({
      where: { merchantId },
      update: {
        organizationName: input.organizationName,
        logoUrl: input.logoUrl,
        brandColor: input.brandColor || DEFAULT_CHECKOUT_CONFIG.brandColor,
        description: input.description,
        supportEmail: input.supportEmail,
        supportPhone: input.supportPhone,
        ...(allowedProvidersStr !== undefined ? { allowedProviders: allowedProvidersStr } : {}),
        ...(allowedReturnUrlsStr !== undefined ? { allowedReturnUrls: allowedReturnUrlsStr } : {}),
      },
      create: {
        merchantId,
        organizationName: input.organizationName,
        logoUrl: input.logoUrl,
        brandColor: input.brandColor || DEFAULT_CHECKOUT_CONFIG.brandColor,
        description: input.description,
        supportEmail: input.supportEmail,
        supportPhone: input.supportPhone,
        allowedProviders: allowedProvidersStr || DEFAULT_CHECKOUT_CONFIG.defaultAllowedProviders.join(','),
        allowedReturnUrls: allowedReturnUrlsStr || '',
      },
    });

    return this.getMerchantCheckoutConfig(merchantId);
  }

  /**
   * List checkout sessions for merchant dashboard history
   */
  public async listMerchantSessions(
    merchantId: string,
    options: { page?: number; limit?: number; status?: string } = {}
  ) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = { merchantId };
    if (options.status) {
      where.status = options.status;
    }

    const [total, sessions] = await Promise.all([
      prisma.checkoutSession.count({ where }),
      prisma.checkoutSession.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          paymentRequest: true,
        },
      }),
    ]);

    return {
      sessions: sessions.map((s) => ({
        id: s.id,
        sessionToken: s.sessionToken,
        checkoutUrl: `${config.webBaseUrl}/pay/${s.id}`,
        status: s.status,
        returnUrl: s.returnUrl,
        cancelUrl: s.cancelUrl,
        expiresAt: s.expiresAt,
        completedAt: s.completedAt,
        createdAt: s.createdAt,
        paymentRequest: {
          id: s.paymentRequest.id,
          reference: s.paymentRequest.reference,
          amount: Number(s.paymentRequest.amount),
          currency: s.paymentRequest.currency,
          description: s.paymentRequest.description,
          status: s.paymentRequest.status,
        },
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const checkoutService = new CheckoutService();
