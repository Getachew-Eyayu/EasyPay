import { Router } from 'express';
import { sandboxController } from '../controllers/sandbox.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

// Test verification endpoint for developer sandbox
router.post('/test-verify', sandboxController.testVerify);

export default router;
