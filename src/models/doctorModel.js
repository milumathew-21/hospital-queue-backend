import db from '../config/database.js';

export const DoctorModel = {
  findAll() {
    return db.find('doctors');
  },

  findById(id) {
    return db.findOne('doctors', (doc) => doc.id === id);
  },

  create(doctorData) {
    return db.insert('doctors', doctorData);
  },

  getSchedule(doctorId, dayOfWeek) {
    const schedules = db.find('doctor_schedules', (s) => s.doctor_id === doctorId);
    if (dayOfWeek !== undefined) {
      return schedules.find((s) => s.day_of_week === dayOfWeek) || null;
    }
    return schedules;
  },

  addSchedule(scheduleData) {
    return db.insert('doctor_schedules', scheduleData);
  },
};

export default DoctorModel;
