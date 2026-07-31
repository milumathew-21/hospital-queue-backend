import { v4 as uuidv4 } from 'uuid';
import AppointmentModel from '../models/appointmentModel.js';
import DoctorModel from '../models/doctorModel.js';
import PatientModel from '../models/patientModel.js';
import QueueService from './queueService.js';
import SlotService from './slotService.js';
import { queueEmitter } from '../events/queueEmitter.js';
import logger from '../utils/logger.js';

export const AppointmentService = {
  // API 1: Create Appointment
  async createAppointment({ patient_id, doctor_id, time_slot, notes }) {
    // 1. Validate Entities
    const patient = PatientModel.findById(patient_id);
    if (!patient) {
      const err = new Error(`Patient with ID ${patient_id} does not exist.`);
      err.statusCode = 404;
      throw err;
    }

    const doctor = DoctorModel.findById(doctor_id);
    if (!doctor) {
      const err = new Error(`Doctor with ID ${doctor_id} does not exist.`);
      err.statusCode = 404;
      throw err;
    }

    // 2. Validate Slot Availability in DB
    const existing = AppointmentModel.findByDoctorAndSlot(doctor_id, time_slot);
    if (existing) {
      const err = new Error(`Time slot ${time_slot} is already booked for Doctor ${doctor.name}.`);
      err.statusCode = 409;
      throw err;
    }

    // 3. Insert Appointment into Database
    const appointmentId = `apt-${uuidv4().slice(0, 8)}`;
    const newAppointment = AppointmentModel.create({
      id: appointmentId,
      patient_id,
      doctor_id,
      time_slot,
      status: 'scheduled',
      notes: notes || '',
    });

    // 4. Add Patient to Redis Queue
    const queuePosition = await QueueService.addToQueue(doctor_id, patient_id);

    // 5. Invalidate Slot Cache in Redis
    await SlotService.invalidateCache(doctor_id, time_slot);

    // 6. Trigger Event
    queueEmitter.emit('APPOINTMENT_CREATED', {
      appointment: newAppointment,
      doctorId: doctor_id,
      queuePosition,
    });

    logger.info(`Created Appointment ${appointmentId} for Patient ${patient_id} with Doctor ${doctor_id}`);

    return {
      appointment: newAppointment,
      patient_details: patient,
      doctor_details: { id: doctor.id, name: doctor.name, specialty: doctor.specialty },
      queue_position: queuePosition,
    };
  },

  // API 2: Get Doctor Queue
  async getDoctorQueue(doctorId) {
    const doctor = DoctorModel.findById(doctorId);
    if (!doctor) {
      const err = new Error(`Doctor with ID ${doctorId} not found.`);
      err.statusCode = 404;
      throw err;
    }

    const queue = await QueueService.getQueue(doctorId);
    return {
      doctor_id: doctorId,
      doctor_name: doctor.name,
      specialty: doctor.specialty,
      total_queued: queue.length,
      queue,
    };
  },

  // API 3: Update Consultation Status
  async updateStatus(appointmentId, status, notes) {
    const appointment = AppointmentModel.findById(appointmentId);
    if (!appointment) {
      const err = new Error(`Appointment with ID ${appointmentId} not found.`);
      err.statusCode = 404;
      throw err;
    }

    // Update DB
    const updatedAppointment = AppointmentModel.updateStatus(appointmentId, status, notes);

    let nextPatient = null;

    // If status is completed, remove patient from Redis queue & trigger next patient event
    if (status === 'completed') {
      await QueueService.removeFromQueue(appointment.doctor_id, appointment.patient_id);
      
      // Get Next Patient from Redis Queue
      nextPatient = await QueueService.getNextPatient(appointment.doctor_id);

      // Trigger event for next patient
      queueEmitter.emit('CONSULTATION_COMPLETED', {
        appointment: updatedAppointment,
        doctorId: appointment.doctor_id,
        nextPatient,
      });
    }

    return {
      appointment: updatedAppointment,
      status_changed_to: status,
      next_patient_in_queue: nextPatient,
    };
  },

  // API 4: Get Next Patient
  async getNextPatient(doctorId) {
    const doctor = DoctorModel.findById(doctorId);
    if (!doctor) {
      const err = new Error(`Doctor with ID ${doctorId} not found.`);
      err.statusCode = 404;
      throw err;
    }

    const nextPatient = await QueueService.getNextPatient(doctorId);
    if (!nextPatient) {
      return {
        doctor_id: doctorId,
        doctor_name: doctor.name,
        has_waiting_patient: false,
        message: 'No patients currently waiting in queue.',
        next_patient: null,
      };
    }

    return {
      doctor_id: doctorId,
      doctor_name: doctor.name,
      has_waiting_patient: true,
      next_patient: nextPatient,
    };
  },

  // API 5: Cancel Appointment
  async cancelAppointment(appointmentId) {
    const appointment = AppointmentModel.findById(appointmentId);
    if (!appointment) {
      const err = new Error(`Appointment with ID ${appointmentId} not found.`);
      err.statusCode = 404;
      throw err;
    }

    // 1. Update status to cancelled in DB
    AppointmentModel.updateStatus(appointmentId, 'cancelled');

    // 2. Remove patient from Redis queue
    await QueueService.removeFromQueue(appointment.doctor_id, appointment.patient_id);

    // 3. Invalidate Slot Cache in Redis
    await SlotService.invalidateCache(appointment.doctor_id, appointment.time_slot);

    // 4. Trigger event
    queueEmitter.emit('APPOINTMENT_CANCELLED', {
      appointmentId,
      doctorId: appointment.doctor_id,
      patientId: appointment.patient_id,
    });

    logger.info(`Cancelled Appointment ${appointmentId}`);

    return {
      success: true,
      message: `Appointment ${appointmentId} cancelled successfully. Removed from queue and cache invalidated.`,
      cancelled_appointment_id: appointmentId,
    };
  },
};

export default AppointmentService;
