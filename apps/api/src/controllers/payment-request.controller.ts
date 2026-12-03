import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { paymentRequestService } from '../services/payment-request.service';
import { createPaymentRequestSchema } from '../validators';

export class PaymentRequestController {
  public async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const validated = createPaymentRequestSchema.parse(req.body);

      const paymentRequest = await paymentRequestService.create(merchantId, validated);

      return res.status(201).json({
        success: true,
        paymentRequestId: paymentRequest.id,
        status: paymentRequest.status,
        amount: Number(paymentRequest.amount),
        currency: paymentRequest.currency,
        externalId: paymentRequest.reference,
        data: paymentRequest,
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

  public async getById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const id = req.params.id;

      const paymentRequest = await paymentRequestService.getById(merchantId, id);

      return res.status(200).json({
        success: true,
        data: paymentRequest,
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

  public async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { status, search, page, limit } = req.query;

      const result = await paymentRequestService.list(merchantId, {
        status: status as any,
        search: search as string,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });

      return res.status(200).json({
        success: true,
        data: result.items,
        meta: result.meta,
      });
    } catch (err) {
      next(err);
    }
  }

  public async cancel(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const id = req.params.id;

      const cancelled = await paymentRequestService.cancel(merchantId, id);

      return res.status(200).json({
        success: true,
        data: cancelled,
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
}

export const paymentRequestController = new PaymentRequestController();
