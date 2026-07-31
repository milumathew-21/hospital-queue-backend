import { Router } from 'express';
import SlotController from '../controllers/slotController.js';
import { validate, doctorParamSchema } from '../middlewares/validate.js';

const router = Router();

// API 6: Get Available Slots
router.get(
  '/:doctor_id/slots',
  validate(doctorParamSchema),
  SlotController.getAvailableSlots
);

// API 7: AI Slot Recommendation (Supports GET and POST)
router.get(
  '/:doctor_id/ai-recommendations',
  validate(doctorParamSchema),
  SlotController.getAIRecommendations
);

router.post(
  '/:doctor_id/ai-recommendations',
  validate(doctorParamSchema),
  SlotController.getAIRecommendations
);

export default router;
