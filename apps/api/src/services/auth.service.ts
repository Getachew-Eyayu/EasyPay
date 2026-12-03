import jwt from 'jsonwebtoken';
import { prisma } from '../utils/prisma';
import { hashPassword, verifyPassword } from '../utils/crypto';
import { config } from '../config';

export class AuthService {
  public async register(input: {
    fullName: string;
    email: string;
    password: string;
    organizationName: string;
    businessPhone: string;
    businessCategory: string;
  }) {
    // Check if user or merchant with this email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });
    if (existingUser) {
      const err: any = new Error('An account with this email address already exists.');
      err.statusCode = 409;
      err.code = 'DUPLICATE_RESOURCE';
      throw err;
    }

    const passwordHash = await hashPassword(input.password);

    // Create Merchant and Owner User in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const merchant = await tx.merchant.create({
        data: {
          organizationName: input.organizationName,
          businessEmail: input.email.toLowerCase(),
          businessPhone: input.businessPhone,
          businessCategory: input.businessCategory,
          subscriptionStatus: 'ACTIVE',
          accountStatus: 'ACTIVE',
        },
      });

      const user = await tx.user.create({
        data: {
          fullName: input.fullName,
          email: input.email.toLowerCase(),
          passwordHash,
          role: 'MERCHANT_OWNER',
        },
      });

      await tx.merchantMember.create({
        data: {
          merchantId: merchant.id,
          userId: user.id,
          role: 'OWNER',
        },
      });

      return { user, merchant };
    });

    const tokens = this.generateTokens({
      userId: result.user.id,
      merchantId: result.merchant.id,
      role: result.user.role,
      email: result.user.email,
    });

    return {
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        role: result.user.role,
      },
      merchant: result.merchant,
      ...tokens,
    };
  }

  public async login(email: string, pass: string) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        memberships: {
          include: { merchant: true },
        },
      },
    });

    if (!user) {
      const err: any = new Error('Invalid email or password.');
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }

    const isMatch = await verifyPassword(pass, user.passwordHash);
    if (!isMatch) {
      const err: any = new Error('Invalid email or password.');
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }

    const primaryMembership = user.memberships[0];
    const merchant = primaryMembership?.merchant || null;

    if (user.role !== 'ADMIN' && (!merchant || merchant.accountStatus === 'SUSPENDED')) {
      const err: any = new Error('Merchant account is suspended or not assigned.');
      err.statusCode = 403;
      err.code = 'FORBIDDEN';
      throw err;
    }

    if (merchant && merchant.accountStatus === 'SUSPENDED') {
      const err: any = new Error('Merchant account is suspended.');
      err.statusCode = 403;
      err.code = 'FORBIDDEN';
      throw err;
    }

    const tokens = this.generateTokens({
      userId: user.id,
      merchantId: merchant ? merchant.id : null,
      role: user.role === 'ADMIN' ? 'ADMIN' : primaryMembership?.role || user.role,
      email: user.email,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      merchant,
      ...tokens,
    };
  }

  public refreshToken(token: string) {
    try {
      const decoded: any = jwt.verify(token, config.jwt.refreshSecret);
      return this.generateTokens({
        userId: decoded.userId,
        merchantId: decoded.merchantId,
        role: decoded.role,
        email: decoded.email,
      });
    } catch {
      const err: any = new Error('Invalid or expired refresh token.');
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }
  }

  private generateTokens(payload: { userId: string; merchantId: string | null; role: string; email: string }) {
    const accessToken = jwt.sign(payload, config.jwt.accessSecret, {
      expiresIn: config.jwt.accessExpiry as any,
    });

    const refreshToken = jwt.sign(payload, config.jwt.refreshSecret, {
      expiresIn: config.jwt.refreshExpiry as any,
    });

    return { accessToken, refreshToken };
  }
}

export const authService = new AuthService();
