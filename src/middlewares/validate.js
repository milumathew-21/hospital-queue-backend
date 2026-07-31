import { z } from 'zod';

export const createAppointmentSchema = z.object({
  body: z.object({
    patient_id: z.string({ required_error: 'patient_id is required' }).min(1),
    doctor_id: z.string({ required_error: 'doctor_id is required' }).min(1),
    time_slot: z.string({ required_error: 'time_slot is required' }).min(5),
    notes: z.string().optional(),
  }),
});

export const updateStatusSchema = z.object({
  params: z.object({
    appointment_id: z.string({ required_error: 'appointment_id is required' }).min(1),
  }),
  body: z.object({
    status: z.enum(['scheduled', 'in-progress', 'completed', 'cancelled'], {
      required_error: 'status is required (scheduled, in-progress, completed, cancelled)',
    }),
    notes: z.string().optional(),
  }),
});

export const doctorParamSchema = z.object({
  params: z.object({
    doctor_id: z.string({ required_error: 'doctor_id is required' }).min(1),
  }),
});

export const appointmentParamSchema = z.object({
  params: z.object({
    appointment_id: z.string({ required_error: 'appointment_id is required' }).min(1),
  }),
});

export const validate = (schema) => async (req, res, next) => {
  try {
    await schema.parseAsync({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    return next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        status: 'error',
        error_code: 'VALIDATION_ERROR',
        message: 'Input validation failed',
        details: error.errors.map((e) => ({
          field: e.path.slice(1).join('.'),
          message: e.message,
        })),
      });
    }
    return next(error);
  }
};
