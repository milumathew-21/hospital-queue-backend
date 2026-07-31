import { Router } from 'express';
import AppointmentController from '../controllers/appointmentController.js';
import { validate, createAppointmentSchema, updateStatusSchema, appointmentParamSchema } from '../middlewares/validate.js';

const router = Router();

// API 1: Create Appointment
router.post(
  '/',
  validate(createAppointmentSchema),
  AppointmentController.createAppointment
);

// API 3: Update Consultation Status
router.put(
  '/:appointment_id/status',
  validate(updateStatusSchema),
  AppointmentController.updateStatus
);

// API 5: Cancel Appointment
router.delete(
  '/:appointment_id',
  validate(appointmentParamSchema),
  AppointmentController.cancelAppointment
);

export default router;
