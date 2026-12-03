import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { prisma } from '../utils/prisma';
import { providerRegistry } from '../integrations/registry';

export class AdminController {
  /**
   * Lists all registered merchants with membership counts and statuses
   */
  public async listMerchants(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchants = await prisma.merchant.findMany({
        include: {
          _count: {
            select: {
              paymentRequests: true,
              verifications: true,
              transactions: true,
              members: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      return res.status(200).json({
        success: true,
        data: merchants,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Updates merchant account status (e.g. ACTIVE or SUSPENDED)
   */
  public async updateMerchantStatus(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { id } = req.params;
      const { accountStatus } = req.body;

      if (!['ACTIVE', 'SUSPENDED'].includes(accountStatus)) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_STATUS', message: 'Status must be ACTIVE or SUSPENDED' },
        });
      }

      const updated = await prisma.merchant.update({
        where: { id },
        data: { accountStatus },
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user?.id || null,
          merchantId: id,
          action: `ADMIN_SET_MERCHANT_STATUS_${accountStatus}`,
          resourceType: 'Merchant',
          resourceId: id,
          details: JSON.stringify({ previous: updated.accountStatus, updated: accountStatus }),
        },
      });

      return res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Platform-wide analytics and provider health monitoring
   */
  public async getPlatformOverview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const [
        totalMerchants,
        totalVerifications,
        verifiedVerifications,
        failedVerifications,
        totalVolumeAgg,
        recentAuditLogs,
      ] = await Promise.all([
        prisma.merchant.count(),
        prisma.paymentVerification.count(),
        prisma.paymentVerification.count({ where: { status: 'VERIFIED' } }),
        prisma.paymentVerification.count({ where: { status: 'FAILED' } }),
        prisma.paymentRequest.aggregate({
          where: { status: 'VERIFIED' },
          _sum: { amount: true },
        }),
        prisma.auditLog.findMany({
          take: 20,
          orderBy: { createdAt: 'desc' },
          include: { user: { select: { email: true, fullName: true } } },
        }),
      ]);

      const providers = providerRegistry.getSupportedProviders();

      return res.status(200).json({
        success: true,
        data: {
          totalMerchants,
          totalVerifications,
          verifiedVerifications,
          failedVerifications,
          platformVerifiedVolume: Number(totalVolumeAgg._sum.amount || 0),
          providers,
          recentAuditLogs,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * System audit logs
   */
  public async getAuditLogs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { limit = '50', page = '1' } = req.query;
      const take = Math.min(100, parseInt(limit as string, 10));
      const skip = (Math.max(1, parseInt(page as string, 10)) - 1) * take;

      const [logs, total] = await Promise.all([
        prisma.auditLog.findMany({
          take,
          skip,
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { email: true, fullName: true } },
            merchant: { select: { organizationName: true } },
          },
        }),
        prisma.auditLog.count(),
      ]);

      return res.status(200).json({
        success: true,
        data: logs,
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
}

export const adminController = new AdminController();
