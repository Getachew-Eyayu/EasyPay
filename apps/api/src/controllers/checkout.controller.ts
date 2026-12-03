import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { checkoutService } from '../services/checkout.service';
import {
  createCheckoutSessionSchema,
  submitCheckoutEvidenceSchema,
  updateCheckoutConfigSchema,
} from '../validators';

export class CheckoutController {
  /**
   * POST /api/v1/checkout/sessions
   * Creates a new hosted checkout session (Authenticated)
   */
  public async createSession(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const validated = createCheckoutSessionSchema.parse(req.body);

      const session = await checkoutService.createSession(merchantId, validated);

      return res.status(201).json({
        success: true,
        checkoutSessionId: session.checkoutSessionId,
        sessionToken: session.sessionToken,
        checkoutUrl: session.checkoutUrl,
        status: session.status,
        expiresAt: session.expiresAt,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code || 'BAD_REQUEST',
            message: err.message,
          },
        });
      }
      next(err);
    }
  }

  /**
   * GET /api/v1/checkout/sessions/:id
   * Public retrieval of checkout session for the customer payment page
   */
  public async getSession(req: Request, res: Response, next: NextFunction) {
    try {
      const identifier = req.params.id;
      const session = await checkoutService.getSessionPublic(identifier);

      return res.status(200).json({
        success: true,
        data: session,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code || 'NOT_FOUND',
            message: err.message,
          },
        });
      }
      next(err);
    }
  }

  /**
   * POST /api/v1/checkout/sessions/:id/evidence
   * Public submission of payment evidence (reference, receipt link, or file upload)
   */
  public async submitEvidence(req: Request, res: Response, next: NextFunction) {
    try {
      const identifier = req.params.id;
      const receiptFile = req.file;

      // Extract and validate body
      const body = {
        provider: req.body.provider,
        evidenceType: req.body.evidenceType || (receiptFile ? 'RECEIPT_UPLOAD' : 'TRANSACTION_REFERENCE'),
        evidenceValue: req.body.evidenceValue || req.body.transactionReference || req.body.receiptUrl || '',
        transactionReference: req.body.transactionReference,
        receiptUrl: req.body.receiptUrl,
        extraFields: typeof req.body.extraFields === 'string' ? JSON.parse(req.body.extraFields) : req.body.extraFields,
      };

      const validated = submitCheckoutEvidenceSchema.parse(body);

      const result = await checkoutService.submitEvidence(identifier, validated as any, receiptFile);

      return res.status(200).json({
        success: result.success,
        data: result,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code || 'BAD_REQUEST',
            message: err.message,
          },
        });
      }
      next(err);
    }
  }

  /**
   * GET /api/v1/checkout/sessions/:id/status
   * Public endpoint to poll current checkout session status
   */
  public async getStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const identifier = req.params.id;
      const statusData = await checkoutService.getSessionStatus(identifier);

      return res.status(200).json({
        success: true,
        data: statusData,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code || 'NOT_FOUND',
            message: err.message,
          },
        });
      }
      next(err);
    }
  }

  /**
   * POST /api/v1/checkout/sessions/:id/cancel
   * Public cancellation of an active checkout session
   */
  public async cancelSession(req: Request, res: Response, next: NextFunction) {
    try {
      const identifier = req.params.id;
      const sessionToken = (req.headers['x-session-token'] || req.body?.sessionToken) as string | undefined;
      const result = await checkoutService.cancelSession(identifier, sessionToken);

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code || 'BAD_REQUEST',
            message: err.message,
          },
        });
      }
      next(err);
    }
  }

  /**
   * GET /api/v1/checkout/config
   * Merchant dashboard retrieval of checkout configuration
   */
  public async getConfig(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const config = await checkoutService.getMerchantCheckoutConfig(merchantId);

      return res.status(200).json({
        success: true,
        data: config,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code || 'INTERNAL_ERROR',
            message: err.message,
          },
        });
      }
      next(err);
    }
  }

  /**
   * PUT /api/v1/checkout/config
   * Merchant dashboard updating of branding, providers, and return URLs
   */
  public async updateConfig(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const validated = updateCheckoutConfigSchema.parse(req.body);

      const updated = await checkoutService.updateMerchantCheckoutConfig(merchantId, validated as any);

      return res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code || 'BAD_REQUEST',
            message: err.message,
          },
        });
      }
      next(err);
    }
  }

  /**
   * GET /api/v1/checkout/sessions
   * Merchant dashboard list of checkout sessions
   */
  public async listSessions(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const status = req.query.status as string | undefined;

      const result = await checkoutService.listMerchantSessions(merchantId, { page, limit, status });

      return res.status(200).json({
        success: true,
        data: result.sessions,
        meta: result.meta,
      });
    } catch (err: any) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          error: {
            code: err.code || 'INTERNAL_ERROR',
            message: err.message,
          },
        });
      }
      next(err);
    }
  }
}

export const checkoutController = new CheckoutController();
