import { prisma } from '../utils/prisma';
import { providerRegistry } from '../integrations/registry';

export interface CreateReceivingAccountInput {
  providerCode: string;
  accountName: string;
  accountNumber: string;
  accountIdentifier?: string;
  isDefault?: boolean;
}

export class ProviderConfigService {
  /**
   * Retrieves list of all supported bank/mobile money providers along with merchant configuration.
   */
  async getProvidersWithMerchantConfig(merchantId: string) {
    const registryProviders = providerRegistry.getSupportedProviders();

    const [merchantConfigs, receivingAccounts] = await Promise.all([
      prisma.providerConfiguration.findMany({ where: { merchantId } }),
      prisma.merchantReceivingAccount.findMany({ where: { merchantId, isActive: true } }),
    ]);

    const configMap = new Map(merchantConfigs.map((c) => [c.providerCode, c]));

    return registryProviders.map((p) => {
      const config = configMap.get(p.code);
      const accounts = receivingAccounts.filter((a) => a.providerCode === p.code);

      return {
        ...p,
        isEnabled: config ? config.isEnabled : true,
        customEndpoint: config?.customEndpoint || null,
        timeoutMs: config?.timeoutMs || 10000,
        receivingAccounts: accounts,
      };
    });
  }

  /**
   * Updates merchant-specific configuration for a provider.
   */
  async updateProviderConfig(
    merchantId: string,
    providerCode: string,
    data: {
      isEnabled?: boolean;
      customEndpoint?: string;
      timeoutMs?: number;
    }
  ) {
    const code = providerCode.toUpperCase();
    return prisma.providerConfiguration.upsert({
      where: {
        merchantId_providerCode: {
          merchantId,
          providerCode: code,
        },
      },
      update: {
        ...(data.isEnabled !== undefined && { isEnabled: data.isEnabled }),
        ...(data.customEndpoint !== undefined && { customEndpoint: data.customEndpoint }),
        ...(data.timeoutMs !== undefined && { timeoutMs: data.timeoutMs }),
      },
      create: {
        merchantId,
        providerCode: code,
        isEnabled: data.isEnabled !== undefined ? data.isEnabled : true,
        customEndpoint: data.customEndpoint,
        timeoutMs: data.timeoutMs || 10000,
      },
    });
  }

  /**
   * Adds a new receiving account for a merchant.
   */
  async addReceivingAccount(merchantId: string, input: CreateReceivingAccountInput) {
    const code = input.providerCode.toUpperCase();

    if (input.isDefault) {
      // Set existing default accounts for this provider to false
      await prisma.merchantReceivingAccount.updateMany({
        where: { merchantId, providerCode: code, isDefault: true },
        data: { isDefault: false },
      });
    }

    return prisma.merchantReceivingAccount.create({
      data: {
        merchantId,
        providerCode: code,
        accountName: input.accountName,
        accountNumber: input.accountNumber.trim(),
        accountIdentifier: input.accountIdentifier?.trim(),
        isDefault: input.isDefault || false,
      },
    });
  }

  /**
   * Lists receiving accounts for a merchant.
   */
  async listReceivingAccounts(merchantId: string, providerCode?: string) {
    const where: any = { merchantId, isActive: true };
    if (providerCode) {
      where.providerCode = providerCode.toUpperCase();
    }
    return prisma.merchantReceivingAccount.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Deactivates or removes a receiving account.
   */
  async deleteReceivingAccount(merchantId: string, accountId: string) {
    const account = await prisma.merchantReceivingAccount.findFirst({
      where: { id: accountId, merchantId },
    });

    if (!account) {
      throw new Error('Receiving account not found.');
    }

    return prisma.merchantReceivingAccount.update({
      where: { id: accountId },
      data: { isActive: false },
    });
  }
}

export const providerConfigService = new ProviderConfigService();
