import db, { initSchema } from '../config/database.js';
import redisClient from '../config/redis.js';
import QueueService from '../services/queueService.js';
import logger from './logger.js';

export async function seedInitialData() {
  initSchema();

  // Clear existing memory/DB state if needed or ensure default rows exist
  const existingDoctors = db.find('doctors');
  if (existingDoctors.length > 0) {
    logger.info('Database already seeded with initial data.');
    return;
  }

  logger.info('Seeding database with doctors, patients, schedules, and past appointments...');

  // 1. Seed Doctors
  const doctors = [
    { id: 'doc-101', name: 'Dr. Sarah Jenkins', specialty: 'Cardiology', max_patients_per_day: 20, avg_consultation_mins: 15 },
    { id: 'doc-102', name: 'Dr. Michael Vance', specialty: 'Neurology', max_patients_per_day: 15, avg_consultation_mins: 20 },
    { id: 'doc-103', name: 'Dr. Emily Chen', specialty: 'Pediatrics', max_patients_per_day: 25, avg_consultation_mins: 12 },
  ];

  for (const doc of doctors) {
    db.insert('doctors', doc);
  }

  // 2. Seed Patients
  const patients = [
    { id: 'pat-201', name: 'John Doe', age: 34, gender: 'Male', phone: '+1-555-0192', email: 'john.doe@example.com' },
    { id: 'pat-202', name: 'Jane Smith', age: 29, gender: 'Female', phone: '+1-555-0144', email: 'jane.smith@example.com' },
    { id: 'pat-203', name: 'Alice Johnson', age: 52, gender: 'Female', phone: '+1-555-0188', email: 'alice.j@example.com' },
    { id: 'pat-204', name: 'Robert Brown', age: 41, gender: 'Male', phone: '+1-555-0177', email: 'rbrown@example.com' },
    { id: 'pat-205', name: 'Maria Garcia', age: 26, gender: 'Female', phone: '+1-555-0166', email: 'm.garcia@example.com' },
  ];

  for (const pat of patients) {
    db.insert('patients', pat);
  }

  // 3. Seed Doctor Schedules (Monday-Friday 09:00 - 17:00)
  for (const doc of doctors) {
    for (let day = 1; day <= 5; day++) {
      db.insert('doctor_schedules', {
        id: `sched-${doc.id}-${day}`,
        doctor_id: doc.id,
        day_of_week: day,
        start_time: '09:00',
        end_time: '17:00',
        slot_duration_mins: doc.avg_consultation_mins,
      });
    }
  }

  // 4. Seed Historical Appointments for AI analysis
  const todayStr = new Date().toISOString().split('T')[0];
  const historicalApps = [
    { id: 'apt-seed-1', patient_id: 'pat-201', doctor_id: 'doc-101', time_slot: `${todayStr} 09:00`, status: 'completed', notes: 'Routine ECG' },
    { id: 'apt-seed-2', patient_id: 'pat-202', doctor_id: 'doc-101', time_slot: `${todayStr} 09:15`, status: 'scheduled', notes: 'Follow up' },
    { id: 'apt-seed-3', patient_id: 'pat-203', doctor_id: 'doc-101', time_slot: `${todayStr} 09:30`, status: 'scheduled', notes: 'Chest pain evaluation' },
    { id: 'apt-seed-4', patient_id: 'pat-204', doctor_id: 'doc-102', time_slot: `${todayStr} 10:00`, status: 'completed', notes: 'Migraine consultation' },
    { id: 'apt-seed-5', patient_id: 'pat-205', doctor_id: 'doc-101', time_slot: `${todayStr} 17:00`, status: 'cancelled', notes: 'Patient requested cancellation' },
  ];

  for (const app of historicalApps) {
    db.insert('appointments', app);
  }

  // 5. Seed Initial Redis Queue for Doctor doc-101
  await QueueService.addToQueue('doc-101', 'pat-202'); // Position 1
  await QueueService.addToQueue('doc-101', 'pat-203'); // Position 2

  logger.info('Database & Redis successfully pre-seeded with sample data!');
}

if (process.argv[1]?.endsWith('seedData.js')) {
  seedInitialData().then(() => {
    logger.info('Seeding finished.');
    process.exit(0);
  });
}

export default seedInitialData;
