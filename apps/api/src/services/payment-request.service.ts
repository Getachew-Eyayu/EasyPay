import { prisma } from '../utils/prisma';
import { PaymentStatus } from '@easypay/shared';
import { Prisma } from '@prisma/client';

export interface CreatePaymentRequestInput {
  externalId?: string;
  reference?: string;
  amount: number;
  currency?: string;
  description?: string;
  customerReference?: string;
  expiresInHours?: number;
  expiresAt?: string | Date;
  metadata?: Record<string, any>;
}

export class PaymentRequestService {
  public async create(merchantId: string, input: CreatePaymentRequestInput) {
    const reference = input.externalId || input.reference || `REF-${Date.now()}`;

    // Check if an active payment request with the same reference already exists
    const existing = await prisma.paymentRequest.findUnique({
      where: {
        merchantId_reference: {
          merchantId,
          reference,
        },
      },
    });

    if (
      existing &&
      (existing.status === 'PENDING' ||
        existing.status === 'PROCESSING' ||
        existing.status === 'REVIEW_REQUIRED')
    ) {
      const error: any = new Error(
        `An active payment request with reference/externalId "${reference}" already exists.`
      );
      error.statusCode = 409;
      error.code = 'DUPLICATE_RESOURCE';
      throw error;
    }

    let expiresAt: Date;
    if (input.expiresAt) {
      expiresAt = new Date(input.expiresAt);
    } else {
      const expiresInHours = input.expiresInHours || 48;
      expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);
    }

    const paymentRequest = await prisma.paymentRequest.create({
      data: {
        merchantId,
        reference,
        amount: new Prisma.Decimal(input.amount),
        currency: (input.currency || 'ETB').toUpperCase(),
        description: input.description,
        customerReference: input.customerReference,
        metadata: input.metadata ? JSON.stringify(input.metadata) : null,
        status: 'PENDING',
        expiresAt,
      },
    });

    return paymentRequest;
  }

  public async getById(merchantId: string, id: string) {
    const pr = await prisma.paymentRequest.findFirst({
      where: { id, merchantId },
      include: {
        verifications: {
          include: { transaction: true, matches: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!pr) {
      const error: any = new Error('Payment request not found.');
      error.statusCode = 404;
      error.code = 'NOT_FOUND';
      throw error;
    }
    return pr;
  }

  public async getByReference(merchantId: string, reference: string) {
    const pr = await prisma.paymentRequest.findFirst({
      where: { reference, merchantId },
      include: {
        verifications: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!pr) {
      const error: any = new Error(`Payment request with reference "${reference}" not found.`);
      error.statusCode = 404;
      error.code = 'NOT_FOUND';
      throw error;
    }
    return pr;
  }

  public async list(
    merchantId: string,
    options: {
      status?: PaymentStatus;
      search?: string;
      page?: number;
      limit?: number;
    } = {}
  ) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = { merchantId };

    if (options.status) {
      where.status = options.status;
    }

    if (options.search) {
      where.OR = [
        { reference: { contains: options.search } },
        { customerReference: { contains: options.search } },
        { description: { contains: options.search } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.paymentRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          verifications: {
            take: 1,
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      prisma.paymentRequest.count({ where }),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  public async cancel(merchantId: string, id: string) {
    const pr = await this.getById(merchantId, id);

    if (pr.status === 'VERIFIED') {
      const error: any = new Error('Cannot cancel an already VERIFIED payment request.');
      error.statusCode = 400;
      error.code = 'BAD_REQUEST';
      throw error;
    }

    return prisma.paymentRequest.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}

export const paymentRequestService = new PaymentRequestService();
