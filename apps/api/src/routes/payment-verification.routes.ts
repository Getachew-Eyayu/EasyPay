import { Router } from 'express';
import { paymentVerificationController } from '../controllers/payment-verification.controller';
import { authenticate } from '../middleware/auth.middleware';
import { receiptUpload } from '../utils/upload';

const router = Router();

router.use(authenticate);

// Submit payment verification (supports JSON payload or multipart image upload)
router.post(
  '/',
  receiptUpload.single('receiptImage'),
  paymentVerificationController.submitVerification
);

// List verifications
router.get('/', paymentVerificationController.listVerifications);

// Get verification by ID
router.get('/:id', paymentVerificationController.getVerificationById);

// Manual review resolution for REVIEW_REQUIRED verifications
router.post('/:id/approve', paymentVerificationController.approveReview);
router.post('/:id/reject', paymentVerificationController.rejectReview);

export default router;
