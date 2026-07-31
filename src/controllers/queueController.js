import AppointmentService from '../services/appointmentService.js';

export const QueueController = {
  // API 2: Get Doctor Queue
  async getDoctorQueue(req, res, next) {
    try {
      const { doctor_id } = req.params;
      const result = await AppointmentService.getDoctorQueue(doctor_id);
      return res.status(200).json({
        status: 'success',
        message: 'Doctor queue retrieved from Redis successfully.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // API 4: Get Next Patient
  async getNextPatient(req, res, next) {
    try {
      const { doctor_id } = req.params;
      const result = await AppointmentService.getNextPatient(doctor_id);
      return res.status(200).json({
        status: 'success',
        message: 'Next patient retrieved from Redis queue.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default QueueController;
