import { Router } from 'express';
import { apiKeyController } from '../controllers/api-key.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/', apiKeyController.createKey);
router.get('/', apiKeyController.listKeys);
router.delete('/:id', apiKeyController.revokeKey);

export default router;
