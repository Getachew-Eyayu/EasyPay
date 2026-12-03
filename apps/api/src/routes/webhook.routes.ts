import { Router } from 'express';
import { webhookController } from '../controllers/webhook.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

// Endpoints
router.post('/', webhookController.createEndpoint);
router.get('/', webhookController.listEndpoints);
router.post('/endpoints', webhookController.createEndpoint);
router.get('/endpoints', webhookController.listEndpoints);
router.delete('/endpoints/:id', webhookController.deleteEndpoint);
router.delete('/:id', webhookController.deleteEndpoint);
router.post('/endpoints/:id/test', webhookController.testEndpoint);
router.post('/:id/test', webhookController.testEndpoint);
router.post('/endpoints/:id/rotate-secret', webhookController.rotateSecret);

// Deliveries
router.get('/deliveries', webhookController.listDeliveries);
router.post('/deliveries/:id/retry', webhookController.retryDelivery);

export default router;
