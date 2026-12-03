import { prisma } from '../utils/prisma';
import { providerRegistry } from '../integrations/registry';
import { matchingRulesService } from './matching-rules.service';
import { ocrService } from './ocr.service';
import { webhookService } from './webhook.service';
import {
  EvidenceType,
  PaymentStatus,
  ProviderVerificationResult,
  parsePastedReceiptMessage,
} from '@easypay/shared';

export interface SubmitVerificationInput {
  paymentRequestId: string;
  provider: string;
  evidenceType: EvidenceType;
  evidenceValue: string; // reference string, URL, or image upload file path
  idempotencyKey?: string;
  isSandbox?: boolean;
  extraFields?: Record<string, any>;
}

export class PaymentVerificationService {
  /**
   * Primary entry point for verifying a customer payment against Ethiopian bank endpoints.
   */
  async verifyPayment(merchantId: string, input: SubmitVerificationInput) {
    const { paymentRequestId, provider: rawProvider, evidenceType, evidenceValue } = input;
    const providerCode = rawProvider.toUpperCase().trim();

    // 1. Verify Payment Request exists and belongs to this merchant (Tenant Isolation)
    const paymentRequest = await prisma.paymentRequest.findFirst({
      where: {
        id: paymentRequestId,
        merchantId,
      },
    });

    if (!paymentRequest) {
      throw {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: `Payment request ${paymentRequestId} not found for this merchant.`,
      };
    }

    // 2. Check Expiration
    if (new Date() > paymentRequest.expiresAt) {
      if (paymentRequest.status !== 'EXPIRED') {
        await prisma.paymentRequest.update({
          where: { id: paymentRequest.id },
          data: { status: 'EXPIRED' },
        });
      }
      throw {
        statusCode: 400,
        code: 'PAYMENT_EXPIRED',
        message: 'This payment request has already expired.',
      };
    }

    // 3. Idempotent check: if already VERIFIED, return existing verification
    if (paymentRequest.status === 'VERIFIED') {
      const existingVerification = await prisma.paymentVerification.findFirst({
        where: { paymentRequestId, status: 'VERIFIED' },
        include: { transaction: true, matches: true },
      });

      return {
        paymentRequestId: paymentRequest.id,
        externalId: paymentRequest.reference,
        status: 'VERIFIED',
        amount: Number(paymentRequest.amount),
        currency: paymentRequest.currency,
        provider: providerCode,
        transactionReference: existingVerification?.transaction?.transactionReference || '',
        verifiedAt: existingVerification?.verifiedAt || paymentRequest.matchedAt,
        isIdempotentReplay: true,
      };
    }

    // 4. Resolve Evidence Value (OCR for uploaded images, link/ref extraction for pasted SMS messages)
    let effectiveEvidenceType: EvidenceType = evidenceType;
    let processedEvidenceValue = evidenceValue;
    let ocrMeta: any = null;

    if (evidenceType === 'RECEIPT_UPLOAD') {
      const ocrResult = await ocrService.extractReceiptData(evidenceValue);
      ocrMeta = ocrResult;
      if (ocrResult.extractedReference) {
        processedEvidenceValue = ocrResult.extractedReference;
      } else {
        // Return review required if OCR cannot identify candidate reference
        const verification = await prisma.paymentVerification.create({
          data: {
            merchantId,
            paymentRequestId,
            providerCode,
            evidenceType,
            evidenceValue,
            status: 'REVIEW_REQUIRED',
            failureReason: 'OCR could not detect a legible transaction reference from the uploaded receipt image.',
            ruleResults: JSON.stringify({ ocrResult }),
          },
        });

        await prisma.paymentRequest.update({
          where: { id: paymentRequestId },
          data: { status: 'REVIEW_REQUIRED' },
        });

        return {
          verificationId: verification.id,
          paymentRequestId: paymentRequest.id,
          status: 'REVIEW_REQUIRED',
          reason: 'OCR inconclusive: manual transaction reference entry recommended.',
          ocrConfidence: ocrResult.confidence,
        };
      }
    } else {
      const parsedMessage = parsePastedReceiptMessage(evidenceValue);
      if (parsedMessage.extractedUrl) {
        processedEvidenceValue = parsedMessage.extractedUrl;
        effectiveEvidenceType = 'RECEIPT_URL';
      } else if (parsedMessage.isMessage && parsedMessage.extractedReference) {
        processedEvidenceValue = parsedMessage.extractedReference;
        effectiveEvidenceType = 'TRANSACTION_REFERENCE';
      }
    }

    // 5. Get Provider Adapter from Registry
    const adapter = providerRegistry.getAdapter(providerCode);
    if (!adapter) {
      throw {
        statusCode: 400,
        code: 'INVALID_PROVIDER',
        message: `Payment provider ${providerCode} is not supported.`,
      };
    }

    if (!adapter.isConfigured) {
      return {
        paymentRequestId: paymentRequest.id,
        status: 'FAILED',
        errorCode: 'NOT_CONFIGURED',
        message: `${adapter.displayName} verification endpoint is not yet configured or pending institutional integration.`,
      };
    }

    // 6. Check Merchant Receiving Accounts for this provider
    const receivingAccounts = await prisma.merchantReceivingAccount.findMany({
      where: {
        merchantId,
        providerCode,
        isActive: true,
      },
    });

    // 7. Check Duplicate Transaction Uniqueness
    // Extract canonical token if evidence is a receipt URL before normalizing
    const candidateRefRaw =
      effectiveEvidenceType === 'RECEIPT_URL' && adapter.extractReferenceFromUrl
        ? adapter.extractReferenceFromUrl(processedEvidenceValue) || processedEvidenceValue
        : processedEvidenceValue;
    const normalizedCandidateRef = candidateRefRaw.toUpperCase().replace(/\s+/g, '');
    const existingTx = await prisma.transaction.findFirst({
      where: {
        providerCode,
        normalizedReference: normalizedCandidateRef,
      },
    });

    let isDuplicate = !!(
      existingTx &&
      existingTx.isUsed &&
      existingTx.paymentRequestId !== paymentRequest.id
    );

    if (isDuplicate) {
      const verification = await prisma.paymentVerification.create({
        data: {
          merchantId,
          paymentRequestId,
          providerCode,
          evidenceType: effectiveEvidenceType,
          evidenceValue,
          status: 'FAILED',
          failureReason: `Transaction reference ${normalizedCandidateRef} has already been verified for another payment request.`,
          ruleResults: JSON.stringify({ duplicateTransactionId: existingTx?.id }),
        },
      });

      return {
        verificationId: verification.id,
        paymentRequestId: paymentRequest.id,
        status: 'FAILED',
        errorCode: 'DUPLICATE_TRANSACTION',
        message: 'This transaction reference has already been consumed and cannot be reused.',
      };
    }

    // 8. Query Provider Endpoint via Adapter
    const providerResult: ProviderVerificationResult = await adapter.verifyTransaction({
      evidenceType: effectiveEvidenceType === 'RECEIPT_UPLOAD' ? 'TRANSACTION_REFERENCE' : effectiveEvidenceType,
      evidenceValue: processedEvidenceValue,
      expectedAmount: Number(paymentRequest.amount),
      expectedCurrency: paymentRequest.currency,
      expectedReceiverAccount: receivingAccounts[0]?.accountNumber,
      extraFields: input.extraFields,
      merchantConfig: {
        isSandbox: input.isSandbox,
        receivingAccounts: receivingAccounts.map((a) => ({
          accountNumber: a.accountNumber,
          accountName: a.accountName,
          accountIdentifier: a.accountIdentifier || undefined,
        })),
      },
    });

    // Re-check uniqueness against the canonical reference returned by the bank (e.g. FT code resolved from a v2- link)
    if (!isDuplicate && providerResult.transactionReference) {
      const officialNormRef = providerResult.transactionReference.toUpperCase().replace(/\s+/g, '');
      if (officialNormRef !== normalizedCandidateRef) {
        const officialExistingTx = await prisma.transaction.findFirst({
          where: {
            providerCode,
            normalizedReference: officialNormRef,
          },
        });
        if (
          officialExistingTx &&
          officialExistingTx.isUsed &&
          officialExistingTx.paymentRequestId !== paymentRequest.id
        ) {
          isDuplicate = true;
        }
      }
    }

    // If public bank endpoint is inconclusive/unavailable, but customer uploaded a receipt slip screenshot:
    // In accordance with PVaaS security principles, receipts are treated as transaction hints,
    // NEVER as automated proof of payment. We flag this for manual merchant review.
    if (
      (!providerResult.success ||
        providerResult.transactionStatus === 'INCONCLUSIVE' ||
        providerResult.transactionStatus === 'FAILED' ||
        providerResult.errorCode === 'PROVIDER_UNAVAILABLE') &&
      evidenceType === 'RECEIPT_UPLOAD' &&
      ocrMeta &&
      ocrMeta.extractedReference &&
      ocrMeta.extractedAmount
    ) {
      providerResult.success = false;
      providerResult.transactionStatus = 'REVIEW_REQUIRED';
      providerResult.transactionReference = ocrMeta.extractedReference;
      providerResult.amount = ocrMeta.extractedAmount;
      providerResult.currency = ocrMeta.extractedCurrency || 'ETB';
      providerResult.receiverName = ocrMeta.receiverName || providerResult.receiverName;
      providerResult.receiverAccount = ocrMeta.receiverPhone || providerResult.receiverAccount;
      providerResult.errorCode = 'OCR_HINT_REQUIRES_MANUAL_REVIEW';
      providerResult.errorMessage =
        'Bank endpoint could not automatically confirm transaction. Uploaded receipt marked for merchant manual review.';
      providerResult.rawResponse = {
        ...(typeof providerResult.rawResponse === 'object' ? providerResult.rawResponse : {}),
        verifiedViaReceiptSlip: false,
        requiresManualReview: true,
        ocrExtracted: ocrMeta,
      };
    }

    // 9. Evaluate Verification & Matching Rules
    const matchRuleResult = matchingRulesService.evaluate({
      expectedAmount: Number(paymentRequest.amount),
      expectedCurrency: paymentRequest.currency,
      paymentRequestCreatedAt: paymentRequest.createdAt,
      paymentRequestExpiresAt: paymentRequest.expiresAt,
      configuredReceivingAccounts: receivingAccounts,
      isTransactionAlreadyUsed: isDuplicate,
      providerResult,
    });

    // 10. Map Decision to Payment & Verification Status
    let finalStatus: PaymentStatus = 'FAILED';
    if (matchRuleResult.decision === 'APPROVED') {
      finalStatus = 'VERIFIED';
    } else if (matchRuleResult.decision === 'REVIEW_REQUIRED') {
      finalStatus = 'REVIEW_REQUIRED';
    } else {
      finalStatus = providerResult.errorCode === 'TRANSACTION_NOT_FOUND' ? 'UNVERIFIED' : 'FAILED';
    }

    const verifiedAt = finalStatus === 'VERIFIED' ? new Date() : null;

    // 11. Transaction Database Persistence
    let transactionRecord = null;
    const finalRef =
      providerResult.transactionReference || normalizedCandidateRef || 'UNKNOWN_REF';
    const finalNormalizedRef = finalRef.toUpperCase().replace(/\s+/g, '');

    if (finalStatus === 'VERIFIED') {
      // Upsert transaction with unique providerCode & normalizedReference constraint
      transactionRecord = await prisma.transaction.upsert({
        where: {
          providerCode_normalizedReference: {
            providerCode,
            normalizedReference: finalNormalizedRef,
          },
        },
        update: {
          amount: providerResult.amount || paymentRequest.amount,
          currency: providerResult.currency || paymentRequest.currency,
          senderName: providerResult.senderName,
          receiverName: providerResult.receiverName,
          receiverAccount: providerResult.receiverAccount,
          transactionDate: providerResult.transactionDate || new Date(),
          isUsed: true,
          paymentRequestId: paymentRequest.id,
          rawResponse: JSON.stringify(providerResult.rawResponse || {}),
        },
        create: {
          merchantId,
          providerCode,
          transactionReference: finalRef,
          normalizedReference: finalNormalizedRef,
          amount: providerResult.amount || paymentRequest.amount,
          currency: providerResult.currency || paymentRequest.currency,
          senderName: providerResult.senderName,
          receiverName: providerResult.receiverName,
          receiverAccount: providerResult.receiverAccount,
          transactionDate: providerResult.transactionDate || new Date(),
          transactionStatus: providerResult.transactionStatus || 'COMPLETED',
          isUsed: true,
          paymentRequestId: paymentRequest.id,
          rawResponse: JSON.stringify(providerResult.rawResponse || {}),
        },
      });
    }

    // 12. Create Payment Verification Record
    const verification = await prisma.paymentVerification.create({
      data: {
        merchantId,
        paymentRequestId: paymentRequest.id,
        providerCode,
        evidenceType: effectiveEvidenceType,
        evidenceValue,
        status: finalStatus,
        failureReason:
          finalStatus !== 'VERIFIED'
            ? matchRuleResult.ruleDetails.notes.join('; ') || providerResult.errorMessage
            : null,
        ruleResults: JSON.stringify(matchRuleResult),
        rawProviderResponse: JSON.stringify(providerResult.rawResponse || {}),
        transactionId: transactionRecord?.id || null,
        verifiedAt,
      },
    });

    // Create TransactionMatch record
    if (transactionRecord) {
      await prisma.transactionMatch.create({
        data: {
          verificationId: verification.id,
          paymentRequestId: paymentRequest.id,
          transactionId: transactionRecord.id,
          amountMatched: matchRuleResult.amountMatched,
          receiverMatched: matchRuleResult.receiverMatched,
          dateMatched: matchRuleResult.dateMatched,
          statusMatched: matchRuleResult.statusMatched,
          confidenceScore: matchRuleResult.confidenceScore,
          decision: matchRuleResult.decision,
          ruleDetails: JSON.stringify(matchRuleResult.ruleDetails),
        },
      });
    }

    // 13. Update Payment Request
    await prisma.paymentRequest.update({
      where: { id: paymentRequest.id },
      data: {
        status: finalStatus,
        matchedTransactionId: transactionRecord?.id || null,
        matchedAt: verifiedAt,
      },
    });

    // 14. Audit Log
    await prisma.auditLog.create({
      data: {
        merchantId,
        action: `PAYMENT_VERIFICATION_${finalStatus}`,
        resourceType: 'PaymentVerification',
        resourceId: verification.id,
        details: JSON.stringify({
          provider: providerCode,
          reference: finalNormalizedRef,
          status: finalStatus,
          rulesPassed: matchRuleResult.decision === 'APPROVED',
        }),
      },
    });

    // 15. Asynchronous Webhook Notification
    const webhookEvent =
      finalStatus === 'VERIFIED'
        ? 'payment.verified'
        : finalStatus === 'REVIEW_REQUIRED'
        ? 'payment.review_required'
        : 'payment.failed';

    // Dispatch webhook asynchronously in background
    webhookService
      .dispatchWebhookEvent(merchantId, {
        event: webhookEvent,
        paymentId: paymentRequest.id,
        merchantId,
        externalId: paymentRequest.reference,
        amount: Number(paymentRequest.amount),
        currency: paymentRequest.currency,
        provider: providerCode,
        transactionReference: finalRef,
        status: finalStatus,
        verifiedAt: verifiedAt ? verifiedAt.toISOString() : undefined,
        failureReason: verification.failureReason || undefined,
        data: {
          verificationId: verification.id,
          confidenceScore: matchRuleResult.confidenceScore,
          isMock: providerResult.isMock,
        },
      })
      .catch((err) => {
        console.error('[PaymentVerificationService] Webhook dispatch error:', err);
      });

    return {
      success: finalStatus === 'VERIFIED',
      verificationId: verification.id,
      paymentRequestId: paymentRequest.id,
      externalId: paymentRequest.reference,
      status: finalStatus,
      amount: Number(paymentRequest.amount),
      currency: paymentRequest.currency,
      provider: providerCode,
      transactionReference: finalRef,
      verifiedAt,
      notes: matchRuleResult.ruleDetails.notes,
      isMock: providerResult.isMock,
      ruleResults: matchRuleResult,
    };
  }

  /**
   * Retrieves verification history by ID with tenant security.
   */
  async getVerificationById(merchantId: string, verificationId: string) {
    const verification = await prisma.paymentVerification.findFirst({
      where: { id: verificationId, merchantId },
      include: {
        paymentRequest: true,
        transaction: true,
        matches: true,
      },
    });

    if (!verification) {
      throw {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Verification record not found.',
      };
    }

    return verification;
  }

  /**
   * Lists verifications with pagination and filtering.
   */
  async listVerifications(
    merchantId: string,
    options: {
      page?: number;
      limit?: number;
      status?: string;
      provider?: string;
    } = {}
  ) {
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = { merchantId };
    if (options.status) where.status = options.status;
    if (options.provider) where.providerCode = options.provider;

    const [items, total] = await Promise.all([
      prisma.paymentVerification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          paymentRequest: true,
          transaction: true,
        },
      }),
      prisma.paymentVerification.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Manually approves or rejects a REVIEW_REQUIRED verification after merchant staff inspection.
   */
  async resolveReview(
    merchantId: string,
    verificationId: string,
    decision: 'APPROVE' | 'REJECT',
    options: { notes?: string; transactionReference?: string; amount?: number; reviewerUserId?: string } = {}
  ) {
    const verification = await prisma.paymentVerification.findFirst({
      where: { id: verificationId, merchantId },
      include: { paymentRequest: true },
    });

    if (!verification) {
      throw {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Verification record not found for this merchant.',
      };
    }

    if (verification.status !== 'REVIEW_REQUIRED') {
      throw {
        statusCode: 400,
        code: 'INVALID_STATE',
        message: `Only REVIEW_REQUIRED verifications can be manually resolved (current status: ${verification.status}).`,
      };
    }

    const paymentRequest = verification.paymentRequest;
    const now = new Date();

    if (decision === 'REJECT') {
      const failureReason =
        options.notes?.trim() || 'Manually rejected by merchant staff during review.';

      const updatedVerification = await prisma.paymentVerification.update({
        where: { id: verification.id },
        data: {
          status: 'FAILED',
          failureReason,
        },
      });

      await prisma.paymentRequest.update({
        where: { id: paymentRequest.id },
        data: { status: 'FAILED' },
      });

      await prisma.checkoutSession.updateMany({
        where: {
          paymentRequestId: paymentRequest.id,
          status: { in: ['REVIEW_REQUIRED', 'VERIFYING', 'AWAITING_PAYMENT'] },
        },
        data: { status: 'UNVERIFIED' },
      });

      await prisma.auditLog.create({
        data: {
          merchantId,
          userId: options.reviewerUserId || null,
          action: 'PAYMENT_REVIEW_REJECTED',
          resourceType: 'PaymentVerification',
          resourceId: verification.id,
          details: JSON.stringify({ notes: failureReason }),
        },
      });

      webhookService
        .dispatchWebhookEvent(merchantId, {
          event: 'payment.failed',
          paymentId: paymentRequest.id,
          merchantId,
          externalId: paymentRequest.reference,
          amount: Number(paymentRequest.amount),
          currency: paymentRequest.currency,
          provider: verification.providerCode,
          transactionReference: verification.evidenceValue,
          status: 'FAILED',
          failureReason,
          data: { verificationId: verification.id, manualReview: true },
        })
        .catch((err) => console.error('[PaymentVerificationService] Webhook dispatch error:', err));

      return {
        success: false,
        verificationId: updatedVerification.id,
        paymentRequestId: paymentRequest.id,
        status: 'FAILED',
        failureReason,
      };
    }

    // APPROVE path: enforce uniqueness on transaction reference
    const resolvedRef = (
      options.transactionReference ||
      verification.evidenceValue ||
      `MANUAL-${verification.id.slice(0, 8)}`
    ).trim();
    const normalizedRef = resolvedRef.toUpperCase().replace(/\s+/g, '');

    const existingTx = await prisma.transaction.findFirst({
      where: {
        providerCode: verification.providerCode,
        normalizedReference: normalizedRef,
      },
    });

    if (existingTx && existingTx.isUsed && existingTx.paymentRequestId !== paymentRequest.id) {
      throw {
        statusCode: 409,
        code: 'DUPLICATE_TRANSACTION',
        message: `Transaction reference ${normalizedRef} is already linked to another payment request.`,
      };
    }

    const approvedAmount = options.amount ?? Number(paymentRequest.amount);

    const transactionRecord = await prisma.transaction.upsert({
      where: {
        providerCode_normalizedReference: {
          providerCode: verification.providerCode,
          normalizedReference: normalizedRef,
        },
      },
      update: {
        amount: approvedAmount,
        currency: paymentRequest.currency,
        isUsed: true,
        paymentRequestId: paymentRequest.id,
      },
      create: {
        merchantId,
        providerCode: verification.providerCode,
        transactionReference: resolvedRef,
        normalizedReference: normalizedRef,
        amount: approvedAmount,
        currency: paymentRequest.currency,
        transactionDate: now,
        transactionStatus: 'COMPLETED',
        isUsed: true,
        paymentRequestId: paymentRequest.id,
        rawResponse: JSON.stringify({
          manualReviewApproved: true,
          notes: options.notes || 'Approved by merchant reviewer',
        }),
      },
    });

    const updatedVerification = await prisma.paymentVerification.update({
      where: { id: verification.id },
      data: {
        status: 'VERIFIED',
        failureReason: null,
        transactionId: transactionRecord.id,
        verifiedAt: now,
      },
    });

    await prisma.transactionMatch.create({
      data: {
        verificationId: verification.id,
        paymentRequestId: paymentRequest.id,
        transactionId: transactionRecord.id,
        amountMatched: true,
        receiverMatched: true,
        dateMatched: true,
        statusMatched: true,
        confidenceScore: 1.0,
        decision: 'VERIFIED',
        ruleDetails: JSON.stringify({
          manualReview: true,
          notes: options.notes || 'Approved by merchant reviewer',
        }),
      },
    });

    await prisma.paymentRequest.update({
      where: { id: paymentRequest.id },
      data: {
        status: 'VERIFIED',
        matchedTransactionId: transactionRecord.id,
        matchedAt: now,
      },
    });

    await prisma.checkoutSession.updateMany({
      where: {
        paymentRequestId: paymentRequest.id,
        status: { in: ['REVIEW_REQUIRED', 'VERIFYING', 'AWAITING_PAYMENT'] },
      },
      data: {
        status: 'VERIFIED',
        completedAt: now,
      },
    });

    await prisma.auditLog.create({
      data: {
        merchantId,
        userId: options.reviewerUserId || null,
        action: 'PAYMENT_REVIEW_APPROVED',
        resourceType: 'PaymentVerification',
        resourceId: verification.id,
        details: JSON.stringify({
          provider: verification.providerCode,
          reference: normalizedRef,
          notes: options.notes,
        }),
      },
    });

    webhookService
      .dispatchWebhookEvent(merchantId, {
        event: 'payment.verified',
        paymentId: paymentRequest.id,
        merchantId,
        externalId: paymentRequest.reference,
        amount: approvedAmount,
        currency: paymentRequest.currency,
        provider: verification.providerCode,
        transactionReference: resolvedRef,
        status: 'VERIFIED',
        verifiedAt: now.toISOString(),
        data: { verificationId: verification.id, manualReview: true },
      })
      .catch((err) => console.error('[PaymentVerificationService] Webhook dispatch error:', err));

    return {
      success: true,
      verificationId: updatedVerification.id,
      paymentRequestId: paymentRequest.id,
      status: 'VERIFIED',
      transactionReference: resolvedRef,
      amount: approvedAmount,
      verifiedAt: now,
    };
  }
}

export const paymentVerificationService = new PaymentVerificationService();
