import { Router } from 'express';
import authRoutes from './auth.routes';
import paymentRequestRoutes from './payment-request.routes';
import paymentVerificationRoutes from './payment-verification.routes';
import providerRoutes from './provider.routes';
import webhookRoutes from './webhook.routes';
import apiKeyRoutes from './api-key.routes';
import analyticsRoutes from './analytics.routes';
import adminRoutes from './admin.routes';
import sandboxRoutes from './sandbox.routes';
import checkoutRoutes from './checkout.routes';

const router = Router();

// Root API v1 Gateway Discovery Endpoint
router.get('/', (_req, res) => {
  res.status(200).json({
    service: 'EasyPay Payment Verification as a Service (PVaaS)',
    version: '2.0.0',
    status: 'ACTIVE',
    documentation: '/api-docs',
    endpoints: {
      health: '/health',
      swaggerDocs: '/api-docs',
      hostedCheckout: '/api/v1/checkout/sessions',
      checkoutConfig: '/api/v1/checkout/config',
      providers: '/api/v1/providers',
      paymentRequests: '/api/v1/payment-requests',
      verifications: '/api/v1/payment-verifications',
      webhooks: '/api/v1/webhooks',
      apiKeys: '/api/v1/api-keys',
      auth: '/api/v1/auth',
    },
  });
});

router.use('/auth', authRoutes);
router.use('/payment-requests', paymentRequestRoutes);
router.use('/payment-verifications', paymentVerificationRoutes);
router.use('/payments', paymentVerificationRoutes);
router.use('/providers', providerRoutes);
router.use('/webhooks', webhookRoutes);
router.use('/api-keys', apiKeyRoutes);
router.use('/dashboard', analyticsRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/admin', adminRoutes);
router.use('/sandbox', sandboxRoutes);
router.use('/checkout', checkoutRoutes);

export default router;
