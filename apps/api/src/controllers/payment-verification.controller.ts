import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { paymentVerificationService } from '../services/payment-verification.service';
import { submitPaymentVerificationSchema, resolveVerificationReviewSchema } from '../validators';
import { EvidenceType } from '@easypay/shared';

export class PaymentVerificationController {
  /**
   * POST /api/v1/payment-verifications
   * Verifies customer payment against Ethiopian bank endpoints via reference, receipt link, or uploaded receipt.
   */
  public async submitVerification(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const merchantId = req.merchant!.id;

      // Handle multipart/form-data upload or standard JSON payload
      let evidenceType: EvidenceType = req.body.evidenceType;
      let evidenceValue: string =
        req.body.evidenceValue || req.body.transactionReference || req.body.receiptUrl;

      if (req.file) {
        evidenceType = 'RECEIPT_UPLOAD';
        evidenceValue = req.file.path;
      }

      const validated = submitPaymentVerificationSchema.parse({
        paymentRequestId: req.body.paymentRequestId,
        provider: req.body.provider,
        evidenceType: evidenceType || 'TRANSACTION_REFERENCE',
        transactionReference: req.body.transactionReference,
        receiptUrl: req.body.receiptUrl,
        evidenceValue,
        payerPhone: req.body.payerPhone,
        extraFields: req.body.extraFields,
      });

      const extraFields = {
        ...(validated.extraFields || {}),
        ...(validated.payerPhone ? { payerPhone: validated.payerPhone } : {}),
      };

      const result = await paymentVerificationService.verifyPayment(merchantId, {
        paymentRequestId: validated.paymentRequestId,
        provider: validated.provider,
        evidenceType: validated.evidenceType,
        evidenceValue: evidenceValue || validated.transactionReference || validated.receiptUrl || '',
        idempotencyKey: (req.headers['idempotency-key'] as string) || undefined,
        isSandbox: req.apiKeyEnvironment === 'SANDBOX' || req.body.isSandbox === true,
        extraFields: Object.keys(extraFields).length > 0 ? extraFields : undefined,
      });

      return res.status(200).json({
        success: result.success,
        data: result,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code || 'VERIFICATION_ERROR',
            message: err.message,
          },
        });
      }
      next(err);
    }
  }

  /**
   * GET /api/v1/payment-verifications/:id
   */
  public async getVerificationById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const merchantId = req.merchant!.id;
      const { id } = req.params;

      const verification = await paymentVerificationService.getVerificationById(
        merchantId,
        id
      );

      return res.status(200).json({
        success: true,
        data: verification,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code,
            message: err.message,
          },
        });
      }
      next(err);
    }
  }

  /**
   * GET /api/v1/payment-verifications
   */
  public async listVerifications(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const merchantId = req.merchant!.id;
      const { page, limit, status, provider } = req.query;

      const result = await paymentVerificationService.listVerifications(merchantId, {
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
        status: status as string,
        provider: provider as string,
      });

      return res.status(200).json({
        success: true,
        data: result.items,
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/payment-verifications/:id/approve
   */
  public async approveReview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { id } = req.params;
      const validated = resolveVerificationReviewSchema.parse(req.body || {});

      const result = await paymentVerificationService.resolveReview(merchantId, id, 'APPROVE', {
        ...validated,
        reviewerUserId: req.user?.id,
      });

      return res.status(200).json({ success: true, data: result });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: { code: err.code || 'REVIEW_ERROR', message: err.message },
        });
      }
      next(err);
    }
  }

  /**
   * POST /api/v1/payment-verifications/:id/reject
   */
  public async rejectReview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { id } = req.params;
      const validated = resolveVerificationReviewSchema.parse(req.body || {});

      const result = await paymentVerificationService.resolveReview(merchantId, id, 'REJECT', {
        ...validated,
        reviewerUserId: req.user?.id,
      });

      return res.status(200).json({ success: true, data: result });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: { code: err.code || 'REVIEW_ERROR', message: err.message },
        });
      }
      next(err);
    }
  }
}

export const paymentVerificationController = new PaymentVerificationController();
