import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { prisma } from '../utils/prisma';

export class AnalyticsController {
  public async getOverview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.merchant) {
        return res.status(200).json({
          success: true,
          data: {
            metrics: {
              totalPaymentRequests: 0,
              verifiedPayments: 0,
              pendingVerifications: 0,
              reviewRequired: 0,
              failedVerifications: 0,
              totalVerifiedAmount: 0,
              verificationSuccessRate: 100,
              webhookDeliveryRate: 100,
              currency: 'ETB',
            },
            chartData: [],
            recentTransactions: [],
            recentVerifications: [],
            providerBreakdown: [],
          },
        });
      }
      const merchantId = req.merchant.id;

      const [
        totalRequests,
        verifiedRequests,
        pendingRequests,
        reviewRequiredRequests,
        failedRequests,
        verifiedVolumeAgg,
        totalDeliveries,
        successfulDeliveries,
        recentTransactions,
        recentVerifications,
        providerStats,
      ] = await Promise.all([
        prisma.paymentRequest.count({ where: { merchantId } }),
        prisma.paymentRequest.count({ where: { merchantId, status: 'VERIFIED' } }),
        prisma.paymentRequest.count({ where: { merchantId, status: 'PENDING' } }),
        prisma.paymentRequest.count({ where: { merchantId, status: 'REVIEW_REQUIRED' } }),
        prisma.paymentRequest.count({ where: { merchantId, status: 'FAILED' } }),
        prisma.paymentRequest.aggregate({
          where: { merchantId, status: 'VERIFIED' },
          _sum: { amount: true },
        }),
        prisma.webhookDelivery.count({
          where: { merchantId },
        }),
        prisma.webhookDelivery.count({
          where: { merchantId, status: 'SUCCESS' },
        }),
        prisma.transaction.findMany({
          where: { merchantId },
          take: 7,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            providerCode: true,
            transactionReference: true,
            amount: true,
            currency: true,
            receiverAccount: true,
            receiverName: true,
            senderName: true,
            transactionDate: true,
            createdAt: true,
          },
        }),
        prisma.paymentVerification.findMany({
          where: { merchantId },
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: { paymentRequest: true },
        }),
        prisma.paymentVerification.groupBy({
          by: ['providerCode'],
          where: { merchantId },
          _count: { id: true },
        }),
      ]);

      const deliverySuccessRate =
        totalDeliveries > 0
          ? Math.round((successfulDeliveries / totalDeliveries) * 100)
          : 100;

      const totalVerifications = verifiedRequests + failedRequests + reviewRequiredRequests;
      const verificationSuccessRate =
        totalVerifications > 0
          ? Math.round((verifiedRequests / totalVerifications) * 100)
          : 100;

      // Group real 7-day transactions for trend chart
      const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const now = new Date();
      const chartData = [];

      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        d.setHours(0, 0, 0, 0);

        const nextD = new Date(d);
        nextD.setDate(nextD.getDate() + 1);

        const dayName = daysOfWeek[d.getDay()];

        const dayPayments = await prisma.paymentRequest.findMany({
          where: {
            merchantId,
            status: 'VERIFIED',
            matchedAt: {
              gte: d,
              lt: nextD,
            },
          },
          select: { amount: true },
        });

        const dayValue = dayPayments.reduce((sum, p) => sum + Number(p.amount), 0);
        chartData.push({
          day: dayName,
          value: dayValue,
          count: dayPayments.length,
        });
      }

      return res.status(200).json({
        success: true,
        data: {
          metrics: {
            totalPaymentRequests: totalRequests,
            verifiedPayments: verifiedRequests,
            pendingVerifications: pendingRequests,
            reviewRequired: reviewRequiredRequests,
            failedVerifications: failedRequests,
            totalVerifiedAmount: Number(verifiedVolumeAgg._sum.amount || 0),
            verificationSuccessRate,
            webhookDeliveryRate: deliverySuccessRate,
            currency: 'ETB',
          },
          chartData,
          recentTransactions,
          recentVerifications,
          providerBreakdown: providerStats.map((p) => ({
            provider: p.providerCode,
            count: p._count.id,
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }

  public async getTransactions(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { provider, search, limit = '30', page = '1' } = req.query;

      const take = Math.min(100, parseInt(limit as string, 10));
      const skip = (Math.max(1, parseInt(page as string, 10)) - 1) * take;

      const where: any = { merchantId };
      if (provider) where.providerCode = (provider as string).toUpperCase();
      if (search) {
        where.OR = [
          { transactionReference: { contains: search as string } },
          { receiverAccount: { contains: search as string } },
          { senderName: { contains: search as string } },
        ];
      }

      const [transactions, total] = await Promise.all([
        prisma.transaction.findMany({
          where,
          take,
          skip,
          orderBy: { createdAt: 'desc' },
        }),
        prisma.transaction.count({ where }),
      ]);

      return res.status(200).json({
        success: true,
        data: transactions,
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

  public async getAnalytics(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    return this.getOverview(req, res, next);
  }
}

export const analyticsController = new AnalyticsController();
