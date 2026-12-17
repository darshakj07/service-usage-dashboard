import { Router } from 'express';
import {
  getHealth,
  getServices,
  getUsage,
} from '../controllers/usageController.js';

const router = Router();

router.get('/health', getHealth);
router.get('/services', getServices);
router.get('/usage', getUsage);

export default router;
