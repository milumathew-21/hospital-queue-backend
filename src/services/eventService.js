import { queueEmitter } from '../events/queueEmitter.js';
import logger from '../utils/logger.js';

let ioInstance = null;

export const EventService = {
  init(io) {
    ioInstance = io;

    io.on('connection', (socket) => {
      logger.info(`Socket connected: ${socket.id}`);
      
      socket.on('join:doctor_room', (doctorId) => {
        socket.join(`doctor:${doctorId}`);
        logger.info(`Socket ${socket.id} joined room doctor:${doctorId}`);
      });

      socket.on('disconnect', () => {
        logger.info(`Socket disconnected: ${socket.id}`);
      });
    });

    // Listen for queue events
    queueEmitter.on('CONSULTATION_COMPLETED', ({ appointment, doctorId, nextPatient }) => {
      logger.info(`Event Triggered: CONSULTATION_COMPLETED for Appt ${appointment.id}`);
      if (ioInstance) {
        ioInstance.to(`doctor:${doctorId}`).emit('queue:updated', {
          event: 'CONSULTATION_COMPLETED',
          completed_appointment: appointment,
          next_patient: nextPatient,
          timestamp: new Date().toISOString(),
        });
        if (nextPatient) {
          ioInstance.to(`doctor:${doctorId}`).emit('patient:next', {
            message: `Next patient call for Doctor ${doctorId}`,
            next_patient: nextPatient,
          });
        }
      }
    });

    queueEmitter.on('APPOINTMENT_CREATED', ({ appointment, doctorId, queuePosition }) => {
      logger.info(`Event Triggered: APPOINTMENT_CREATED for Appt ${appointment.id}`);
      if (ioInstance) {
        ioInstance.to(`doctor:${doctorId}`).emit('queue:updated', {
          event: 'APPOINTMENT_CREATED',
          appointment,
          queue_position: queuePosition,
          timestamp: new Date().toISOString(),
        });
      }
    });

    queueEmitter.on('APPOINTMENT_CANCELLED', ({ appointmentId, doctorId, patientId }) => {
      logger.info(`Event Triggered: APPOINTMENT_CANCELLED for Appt ${appointmentId}`);
      if (ioInstance) {
        ioInstance.to(`doctor:${doctorId}`).emit('queue:updated', {
          event: 'APPOINTMENT_CANCELLED',
          appointment_id: appointmentId,
          patient_id: patientId,
          timestamp: new Date().toISOString(),
        });
      }
    });
  },

  emitEvent(eventName, payload) {
    queueEmitter.emit(eventName, payload);
  },
};

export default EventService;
