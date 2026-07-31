import redisClient from '../config/redis.js';
import PatientModel from '../models/patientModel.js';
import logger from '../utils/logger.js';

export const QueueService = {
  getQueueKey(doctorId) {
    return `queue:doctor:${doctorId}`;
  },

  async addToQueue(doctorId, patientId) {
    const key = this.getQueueKey(doctorId);
    const length = await redisClient.rpush(key, patientId);
    logger.info(`Patient ${patientId} added to Redis queue for doctor ${doctorId}. Position: ${length}`);
    return length;
  },

  async getQueue(doctorId) {
    const key = this.getQueueKey(doctorId);
    const patientIds = await redisClient.lrange(key, 0, -1);
    
    // Enrich with patient details from DB
    const patientList = [];
    for (let i = 0; i < patientIds.length; i++) {
      const patientId = patientIds[i];
      const patient = PatientModel.findById(patientId);
      patientList.push({
        position: i + 1,
        patient_id: patientId,
        patient_name: patient ? patient.name : 'Unknown Patient',
        age: patient ? patient.age : null,
        gender: patient ? patient.gender : null,
        phone: patient ? patient.phone : null,
      });
    }
    return patientList;
  },

  async removeFromQueue(doctorId, patientId) {
    const key = this.getQueueKey(doctorId);
    const removedCount = await redisClient.lrem(key, 0, patientId);
    logger.info(`Removed patient ${patientId} from Redis queue for doctor ${doctorId}. Matches removed: ${removedCount}`);
    return removedCount > 0;
  },

  async getNextPatient(doctorId) {
    const key = this.getQueueKey(doctorId);
    const patientIds = await redisClient.lrange(key, 0, 0);
    if (!patientIds || patientIds.length === 0) {
      return null;
    }
    const nextPatientId = patientIds[0];
    const patient = PatientModel.findById(nextPatientId);
    return {
      position: 1,
      patient_id: nextPatientId,
      patient_name: patient ? patient.name : 'Unknown Patient',
      age: patient ? patient.age : null,
      gender: patient ? patient.gender : null,
      phone: patient ? patient.phone : null,
      doctor_id: doctorId,
    };
  },

  async popNextPatient(doctorId) {
    const key = this.getQueueKey(doctorId);
    const patientId = await redisClient.lpop(key);
    return patientId;
  },
};

export default QueueService;
