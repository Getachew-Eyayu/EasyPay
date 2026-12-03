import { Response, NextFunction } from 'express';
import crypto from 'crypto';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { prisma } from '../utils/prisma';
import { webhookService } from '../services/webhook.service';
import { createWebhookEndpointSchema } from '../validators';

export class WebhookController {
  public async createEndpoint(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const validated = createWebhookEndpointSchema.parse(req.body);

      const secret = `whsec_${crypto.randomBytes(24).toString('hex')}`;

      const endpoint = await prisma.webhookEndpoint.create({
        data: {
          merchantId,
          url: validated.url,
          description: validated.description,
          events: validated.events.join(','),
          secret,
          isActive: true,
        },
      });

      return res.status(201).json({
        success: true,
        data: {
          id: endpoint.id,
          url: endpoint.url,
          description: endpoint.description,
          events: validated.events,
          secret, // ONLY SHOWN ONCE
          isActive: endpoint.isActive,
          createdAt: endpoint.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  public async listEndpoints(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;

      const endpoints = await prisma.webhookEndpoint.findMany({
        where: { merchantId },
        select: {
          id: true,
          url: true,
          description: true,
          events: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      const formatted = endpoints.map((ep) => ({
        ...ep,
        events: ep.events.split(',').map((e) => e.trim()),
      }));

      return res.status(200).json({
        success: true,
        data: formatted,
      });
    } catch (err) {
      next(err);
    }
  }

  public async deleteEndpoint(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { id } = req.params;

      await prisma.webhookEndpoint.deleteMany({
        where: { id, merchantId },
      });

      return res.status(200).json({
        success: true,
        data: { message: 'Webhook endpoint deleted successfully.' },
      });
    } catch (err) {
      next(err);
    }
  }

  public async testEndpoint(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { id } = req.params;

      const result = await webhookService.testEndpoint(id, merchantId);

      return res.status(200).json({
        success: result.success,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public async rotateSecret(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { id } = req.params;

      const endpoint = await prisma.webhookEndpoint.findFirst({
        where: { id, merchantId },
      });

      if (!endpoint) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Webhook endpoint not found.' },
        });
      }

      const newSecret = `whsec_${crypto.randomBytes(24).toString('hex')}`;
      await prisma.webhookEndpoint.update({
        where: { id: endpoint.id },
        data: { secret: newSecret },
      });

      return res.status(200).json({
        success: true,
        data: {
          id: endpoint.id,
          secret: newSecret,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  public async listDeliveries(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { limit = '30', page = '1' } = req.query;

      const take = Math.min(100, parseInt(limit as string, 10));
      const skip = (Math.max(1, parseInt(page as string, 10)) - 1) * take;

      const [deliveries, total] = await Promise.all([
        prisma.webhookDelivery.findMany({
          where: { merchantId },
          include: {
            webhookEndpoint: {
              select: { url: true, description: true },
            },
          },
          take,
          skip,
          orderBy: { createdAt: 'desc' },
        }),
        prisma.webhookDelivery.count({
          where: { merchantId },
        }),
      ]);

      return res.status(200).json({
        success: true,
        data: deliveries,
        meta: {
          total,
          page: parseInt(page as string, 10),
          limit: take,
          totalPages: Math.ceil(total / take),
        },
      });
    } catch (err) {
      next(err);
    }
  }

  public async retryDelivery(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { id } = req.params;

      const updated = await webhookService.retryDelivery(merchantId, id);

      return res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: { code: 'RETRY_FAILED', message: err.message },
      });
    }
  }
}

export const webhookController = new WebhookController();
