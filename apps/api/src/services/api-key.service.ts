import { prisma } from '../utils/prisma';
import { generateApiKey, hashStringSha256 } from '../utils/crypto';
import { ApiKeyEnvironment } from '@easypay/shared';

export class ApiKeyService {
  public async createApiKey(merchantId: string, name: string, environment: ApiKeyEnvironment = 'SANDBOX') {
    const { apiKey, keyPrefix, keyHash } = generateApiKey(environment);

    const record = await prisma.apiKey.create({
      data: {
        merchantId,
        name,
        keyPrefix,
        keyHash,
        environment,
      },
    });

    return {
      id: record.id,
      name: record.name,
      keyPrefix: record.keyPrefix,
      environment: record.environment,
      secretKey: apiKey, // ONLY RETURNED ONCE!
      createdAt: record.createdAt,
    };
  }

  public async listApiKeys(merchantId: string) {
    return prisma.apiKey.findMany({
      where: { merchantId },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        environment: true,
        isRevoked: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  public async revokeApiKey(merchantId: string, id: string) {
    const key = await prisma.apiKey.findFirst({
      where: { id, merchantId },
    });

    if (!key) {
      throw new Error('API key not found');
    }

    return prisma.apiKey.update({
      where: { id },
      data: { isRevoked: true },
    });
  }

  public async authenticateApiKey(rawKey: string) {
    if (!rawKey || typeof rawKey !== 'string') return null;

    const keyHash = hashStringSha256(rawKey.trim());
    const apiKey = await prisma.apiKey.findUnique({
      where: { keyHash },
      include: { merchant: true },
    });

    if (!apiKey || apiKey.isRevoked) {
      return null;
    }

    if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
      return null;
    }

    if (apiKey.merchant.accountStatus === 'SUSPENDED') {
      return null;
    }

    // Update lastUsedAt asynchronously
    prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    }).catch(() => {});

    return {
      merchant: apiKey.merchant,
      environment: apiKey.environment,
      keyId: apiKey.id,
    };
  }
}

export const apiKeyService = new ApiKeyService();
