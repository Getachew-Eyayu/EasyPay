import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { apiKeyService } from '../services/api-key.service';
import { prisma } from '../utils/prisma';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
  merchant?: {
    id: string;
    organizationName: string;
    subscriptionStatus: string;
    accountStatus: string;
  };
  authType?: 'JWT' | 'API_KEY';
  apiKeyEnvironment?: 'SANDBOX' | 'PRODUCTION';
}

/**
 * Universal authentication middleware supporting both JWT (Dashboard) and API Key (Developer Integration)
 */
export async function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers['authorization'];
    const apiKeyHeader = req.headers['x-api-key'] as string;

    // 1. Try API Key Authentication (x-api-key or Bearer ep_...)
    let rawApiKey: string | null = apiKeyHeader || null;
    if (authHeader && authHeader.startsWith('Bearer ep_')) {
      rawApiKey = authHeader.substring(7).trim();
    }

    if (rawApiKey) {
      const apiKeyAuth = await apiKeyService.authenticateApiKey(rawApiKey);
      if (!apiKeyAuth) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Invalid or revoked API key.',
          },
        });
      }

      req.merchant = apiKeyAuth.merchant;
      req.authType = 'API_KEY';
      req.apiKeyEnvironment = apiKeyAuth.environment as any;
      return next();
    }

    // 2. Try JWT Bearer Authentication
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      let decoded: any;

      try {
        decoded = jwt.verify(token, config.jwt.accessSecret);
      } catch {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Invalid or expired access token.',
          },
        });
      }

      if (decoded.merchantId) {
        const merchant = await prisma.merchant.findUnique({
          where: { id: decoded.merchantId },
        });

        if (!merchant || merchant.accountStatus === 'SUSPENDED') {
          return res.status(403).json({
            success: false,
            error: {
              code: 'FORBIDDEN',
              message: 'Merchant account is suspended or inactive.',
            },
          });
        }
        req.merchant = merchant;
      } else if (decoded.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Merchant context is required for this account.',
          },
        });
      }

      req.user = {
        id: decoded.userId,
        email: decoded.email,
        role: decoded.role,
      };
      req.authType = 'JWT';
      return next();
    }

    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Provide a valid Bearer JWT token or x-api-key header.',
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Enforces role-based permissions
 */
export function requireRole(...allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    // API key callers have programmatic access equivalent to MERCHANT_OWNER within their own merchant scope.
    // They are NEVER allowed into platform ADMIN operations.
    if (req.authType === 'API_KEY') {
      if (allowedRoles.includes('ADMIN') && !allowedRoles.includes('MERCHANT_OWNER')) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'API keys cannot perform platform administrative actions.',
          },
        });
      }
      return next();
    }

    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to perform this action.',
        },
      });
    }

    next();
  };
}
