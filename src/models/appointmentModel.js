import db from '../config/database.js';

export const AppointmentModel = {
  findAll() {
    return db.find('appointments');
  },

  findById(id) {
    return db.findOne('appointments', (app) => app.id === id);
  },

  findByDoctorAndSlot(doctorId, timeSlot) {
    return db.findOne(
      'appointments',
      (app) => app.doctor_id === doctorId && app.time_slot === timeSlot && app.status !== 'cancelled'
    );
  },

  findByDoctorAndDate(doctorId, dateStr) {
    // dateStr format: "YYYY-MM-DD"
    return db.find(
      'appointments',
      (app) => app.doctor_id === doctorId && app.time_slot.startsWith(dateStr) && app.status !== 'cancelled'
    );
  },

  findByDoctorHistory(doctorId) {
    return db.find('appointments', (app) => app.doctor_id === doctorId);
  },

  create(appointmentData) {
    const record = {
      status: 'scheduled',
      notes: '',
      ...appointmentData,
    };
    return db.insert('appointments', record);
  },

  updateStatus(id, status, notes) {
    const updates = { status };
    if (notes !== undefined) updates.notes = notes;
    return db.update('appointments', (app) => app.id === id, updates);
  },

  delete(id) {
    return db.delete('appointments', (app) => app.id === id);
  },
};

export default AppointmentModel;
