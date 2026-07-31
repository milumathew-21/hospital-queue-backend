import redisClient from '../config/redis.js';
import DoctorModel from '../models/doctorModel.js';
import AppointmentModel from '../models/appointmentModel.js';
import logger from '../utils/logger.js';

export const SlotService = {
  getCacheKey(doctorId, dateStr) {
    return `slots:doctor:${doctorId}:${dateStr}`;
  },

  async getAvailableSlots(doctorId, dateStr) {
    const cacheKey = this.getCacheKey(doctorId, dateStr);

    // 1. Check Redis Cache
    const cachedSlots = await redisClient.get(cacheKey);
    if (cachedSlots) {
      logger.info(`Cache HIT for doctor slots (${cacheKey})`);
      return {
        source: 'redis_cache',
        doctor_id: doctorId,
        date: dateStr,
        available_slots: JSON.parse(cachedSlots),
      };
    }

    logger.info(`Cache MISS for doctor slots (${cacheKey}). Computing from database...`);

    // 2. Fetch Doctor & Schedule
    const doctor = DoctorModel.findById(doctorId);
    if (!doctor) {
      throw new Error(`Doctor with ID ${doctorId} not found`);
    }

    // Determine Day of Week from dateStr ("YYYY-MM-DD")
    const dateObj = new Date(dateStr);
    const dayOfWeek = dateObj.getDay();

    const schedule = DoctorModel.getSchedule(doctorId, dayOfWeek) || {
      start_time: '09:00',
      end_time: '17:00',
      slot_duration_mins: doctor.avg_consultation_mins || 15,
    };

    // 3. Generate all possible slots for the day
    const allSlots = this.generateTimeSlots(
      dateStr,
      schedule.start_time,
      schedule.end_time,
      schedule.slot_duration_mins
    );

    // 4. Fetch booked appointments for doctor on dateStr
    const bookedAppointments = AppointmentModel.findByDoctorAndDate(doctorId, dateStr);
    const bookedSlotTimes = new Set(bookedAppointments.map((app) => app.time_slot));

    // 5. Filter out booked slots
    const availableSlots = allSlots.filter((slot) => !bookedSlotTimes.has(slot));

    // 6. Cache result in Redis with 300 seconds TTL
    await redisClient.setex(cacheKey, 300, JSON.stringify(availableSlots));

    return {
      source: 'database_computed',
      doctor_id: doctorId,
      date: dateStr,
      available_slots: availableSlots,
    };
  },

  async invalidateCache(doctorId, timeSlot) {
    const dateStr = timeSlot.split(' ')[0] || timeSlot.split('T')[0];
    const cacheKey = this.getCacheKey(doctorId, dateStr);
    await redisClient.del(cacheKey);
    logger.info(`Invalidated Redis slot cache key: ${cacheKey}`);
  },

  generateTimeSlots(dateStr, startTimeStr, endTimeStr, durationMins) {
    const slots = [];
    const [startHour, startMin] = startTimeStr.split(':').map(Number);
    const [endHour, endMin] = endTimeStr.split(':').map(Number);

    let current = new Date(`${dateStr}T${startTimeStr.padStart(5, '0')}:00`);
    const end = new Date(`${dateStr}T${endTimeStr.padStart(5, '0')}:00`);

    while (current < end) {
      const hours = String(current.getHours()).padStart(2, '0');
      const minutes = String(current.getMinutes()).padStart(2, '0');
      slots.push(`${dateStr} ${hours}:${minutes}`);
      current.setMinutes(current.getMinutes() + durationMins);
    }
    return slots;
  },
};

export default SlotService;
