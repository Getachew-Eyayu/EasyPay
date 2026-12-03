import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { apiKeyService } from '../services/api-key.service';
import { createApiKeySchema } from '../validators';

export class ApiKeyController {
  public async createKey(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const validated = createApiKeySchema.parse(req.body);

      const apiKey = await apiKeyService.createApiKey(merchantId, validated.name, validated.environment);

      return res.status(201).json({
        success: true,
        data: apiKey,
      });
    } catch (err) {
      next(err);
    }
  }

  public async listKeys(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const keys = await apiKeyService.listApiKeys(merchantId);

      return res.status(200).json({
        success: true,
        data: keys,
      });
    } catch (err) {
      next(err);
    }
  }

  public async revokeKey(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const { id } = req.params;

      const revoked = await apiKeyService.revokeApiKey(merchantId, id);

      return res.status(200).json({
        success: true,
        data: {
          id: revoked.id,
          isRevoked: revoked.isRevoked,
          message: 'API key revoked successfully.',
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const apiKeyController = new ApiKeyController();
