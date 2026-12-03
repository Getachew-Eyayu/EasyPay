import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { paymentVerificationService } from '../services/payment-verification.service';
import { paymentRequestService } from '../services/payment-request.service';
import crypto from 'crypto';

export class SandboxController {
  /**
   * POST /api/v1/sandbox/test-verify
   * Allows developers to test verification workflows using mock or sandbox bank references.
   */
  public async testVerify(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const merchantId = req.merchant!.id;
      const {
        provider = 'CBE',
        amount = 1500,
        currency = 'ETB',
        evidenceType = 'TRANSACTION_REFERENCE',
        customReference,
      } = req.body;

      // 1. Create a transient sandbox payment request
      const externalId = `TEST-ORDER-${Date.now().toString().slice(-6)}`;
      const paymentRequest = await paymentRequestService.create(merchantId, {
        externalId,
        amount: Number(amount),
        currency,
        description: 'EasyPay Sandbox Automated Verification Test',
        customerReference: 'TEST-CUSTOMER-01',
        expiresInHours: 24,
      });

      // 2. Formulate mock transaction reference
      const mockRef =
        customReference ||
        `MOCK-${provider.toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      // 3. Trigger verification engine
      const verificationResult = await paymentVerificationService.verifyPayment(merchantId, {
        paymentRequestId: paymentRequest.id,
        provider,
        evidenceType,
        evidenceValue: mockRef,
      });

      return res.status(200).json({
        success: true,
        data: {
          testPaymentRequest: {
            id: paymentRequest.id,
            externalId: paymentRequest.reference,
            amount: Number(paymentRequest.amount),
            currency: paymentRequest.currency,
          },
          simulatedReference: mockRef,
          verificationResult,
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const sandboxController = new SandboxController();
