import { Router } from 'express';
import { providerController } from '../controllers/provider.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

// List supported providers with merchant config
router.get('/', providerController.listProviders);

// Receiving accounts management
router.get('/receiving-accounts', providerController.listReceivingAccounts);
router.post('/receiving-accounts', providerController.addReceivingAccount);
router.delete('/receiving-accounts/:id', providerController.deleteReceivingAccount);

// Provider detail & config
router.get('/:code', providerController.getProviderByCode);
router.put('/:code/config', providerController.updateProviderConfig);

export default router;
