import AppointmentService from '../services/appointmentService.js';

export const AppointmentController = {
  // API 1: Create Appointment
  async createAppointment(req, res, next) {
    try {
      const result = await AppointmentService.createAppointment(req.body);
      return res.status(201).json({
        status: 'success',
        message: 'Appointment created successfully and patient queued.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // API 3: Update Consultation Status
  async updateStatus(req, res, next) {
    try {
      const { appointment_id } = req.params;
      const { status, notes } = req.body;
      const result = await AppointmentService.updateStatus(appointment_id, status, notes);
      return res.status(200).json({
        status: 'success',
        message: `Consultation status updated to ${status}.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // API 5: Cancel Appointment
  async cancelAppointment(req, res, next) {
    try {
      const { appointment_id } = req.params;
      const result = await AppointmentService.cancelAppointment(appointment_id);
      return res.status(200).json({
        status: 'success',
        message: result.message,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default AppointmentController;
