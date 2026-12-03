import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { providerConfigService } from '../services/provider-config.service';
import { providerRegistry } from '../integrations/registry';
import {
  createReceivingAccountSchema,
  updateProviderConfigSchema,
} from '../validators';

export class ProviderController {
  /**
   * GET /api/v1/providers
   */
  public async listProviders(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const providers = await providerConfigService.getProvidersWithMerchantConfig(merchantId);

      return res.status(200).json({
        success: true,
        data: providers,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/providers/:code
   */
  public async getProviderByCode(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const code = req.params.code.toUpperCase();
      const adapter = providerRegistry.getAdapter(code);

      if (!adapter) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Provider ${code} not supported.`,
          },
        });
      }

      const providers = await providerConfigService.getProvidersWithMerchantConfig(merchantId);
      const provider = providers.find((p) => p.code === code);

      return res.status(200).json({
        success: true,
        data: provider,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * PUT /api/v1/providers/:code/config
   */
  public async updateProviderConfig(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const code = req.params.code.toUpperCase();
      const validated = updateProviderConfigSchema.parse(req.body);

      const config = await providerConfigService.updateProviderConfig(
        merchantId,
        code,
        validated
      );

      return res.status(200).json({
        success: true,
        data: config,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/providers/receiving-accounts
   */
  public async addReceivingAccount(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const validated = createReceivingAccountSchema.parse(req.body);

      const account = await providerConfigService.addReceivingAccount(
        merchantId,
        validated
      );

      return res.status(201).json({
        success: true,
        data: account,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/providers/receiving-accounts
   */
  public async listReceivingAccounts(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const providerCode = req.query.provider as string | undefined;

      const accounts = await providerConfigService.listReceivingAccounts(
        merchantId,
        providerCode
      );

      return res.status(200).json({
        success: true,
        data: accounts,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /api/v1/providers/receiving-accounts/:id
   */
  public async deleteReceivingAccount(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const id = req.params.id;

      await providerConfigService.deleteReceivingAccount(merchantId, id);

      return res.status(200).json({
        success: true,
        message: 'Receiving account deactivated successfully.',
      });
    } catch (err) {
      next(err);
    }
  }
}

export const providerController = new ProviderController();
