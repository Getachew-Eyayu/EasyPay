import { Router } from 'express';
import { adminController } from '../controllers/admin.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);
router.use(requireRole('ADMIN'));

// List all registered merchants
router.get('/merchants', adminController.listMerchants);

// Update merchant status (e.g. SUSPEND or ACTIVATE)
router.post('/merchants/:id/status', adminController.updateMerchantStatus);

// Platform-wide health and analytics overview
router.get('/overview', adminController.getPlatformOverview);

// Platform audit logs
router.get('/audit-logs', adminController.getAuditLogs);

export default router;
