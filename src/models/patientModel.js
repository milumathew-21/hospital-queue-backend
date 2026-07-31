import db from '../config/database.js';

export const PatientModel = {
  findAll() {
    return db.find('patients');
  },

  findById(id) {
    return db.findOne('patients', (p) => p.id === id);
  },

  create(patientData) {
    return db.insert('patients', patientData);
  },
};

export default PatientModel;
