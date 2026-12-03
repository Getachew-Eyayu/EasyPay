import { Router } from 'express';
import { checkoutController } from '../controllers/checkout.controller';
import { authenticate } from '../middleware/auth.middleware';
import { checkoutEvidenceLimiter } from '../middleware/rate-limit.middleware';
import { receiptUpload } from '../utils/upload';

const router = Router();

// --- Merchant Management Endpoints (Authenticated via API Key or JWT) ---
// Create a new checkout session linked to a payment request
router.post('/sessions', authenticate, checkoutController.createSession);

// List merchant's historical checkout sessions
router.get('/sessions', authenticate, checkoutController.listSessions);

// Get and update merchant checkout configuration (branding, allowed providers, return URLs)
router.get('/config', authenticate, checkoutController.getConfig);
router.put('/config', authenticate, checkoutController.updateConfig);

// --- Public Customer Checkout Endpoints (No merchant secrets required) ---
// Retrieve checkout session details for rendering the hosted checkout page
router.get('/sessions/:id', checkoutController.getSession);

// Submit payment evidence (reference number, receipt URL, or uploaded receipt image)
router.post(
  '/sessions/:id/evidence',
  checkoutEvidenceLimiter,
  receiptUpload.single('receiptImage'),
  checkoutController.submitEvidence
);

// Check current checkout session status
router.get('/sessions/:id/status', checkoutController.getStatus);

// Cancel a checkout session
router.post('/sessions/:id/cancel', checkoutController.cancelSession);

export default router;
