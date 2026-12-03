import { Router } from 'express';
import { paymentRequestController } from '../controllers/payment-request.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/', paymentRequestController.create);
router.get('/', paymentRequestController.list);
router.get('/:id', paymentRequestController.getById);
router.post('/:id/cancel', paymentRequestController.cancel);

export default router;
