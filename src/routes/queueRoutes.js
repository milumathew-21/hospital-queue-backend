import { Router } from 'express';
import QueueController from '../controllers/queueController.js';
import { validate, doctorParamSchema } from '../middlewares/validate.js';

const router = Router();

// API 2: Get Doctor Queue
router.get(
  '/:doctor_id/queue',
  validate(doctorParamSchema),
  QueueController.getDoctorQueue
);

// API 4: Get Next Patient
router.get(
  '/:doctor_id/next',
  validate(doctorParamSchema),
  QueueController.getNextPatient
);

export default router;
