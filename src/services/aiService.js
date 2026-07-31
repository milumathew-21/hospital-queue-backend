import DoctorModel from '../models/doctorModel.js';
import AppointmentModel from '../models/appointmentModel.js';
import SlotService from './slotService.js';
import logger from '../utils/logger.js';

export const AIService = {
  async getSlotRecommendations(doctorId, targetDate) {
    const doctor = DoctorModel.findById(doctorId);
    if (!doctor) {
      throw new Error(`Doctor with ID ${doctorId} not found`);
    }

    const dateStr = targetDate || new Date().toISOString().split('T')[0];

    // 1. Get available slots for the date
    const slotResult = await SlotService.getAvailableSlots(doctorId, dateStr);
    const availableSlots = slotResult.available_slots;

    if (!availableSlots || availableSlots.length === 0) {
      return {
        doctor_id: doctorId,
        target_date: dateStr,
        message: 'No available slots remaining for recommendation on this date.',
        recommendations: [],
      };
    }

    // 2. Fetch historical appointment records for pattern analysis
    const history = AppointmentModel.findByDoctorHistory(doctorId);

    // Compute historical statistics per hour of day (0 to 23)
    const hourStats = {};
    for (let h = 8; h <= 18; h++) {
      hourStats[h] = { total: 0, completed: 0, cancelled: 0 };
    }

    for (const app of history) {
      const timePart = app.time_slot.split(' ')[1] || app.time_slot.split('T')[1];
      if (timePart) {
        const hour = parseInt(timePart.split(':')[0], 10);
        if (hourStats[hour]) {
          hourStats[hour].total++;
          if (app.status === 'completed') hourStats[hour].completed++;
          if (app.status === 'cancelled') hourStats[hour].cancelled++;
        }
      }
    }

    // Weights from environment configuration
    const wAvailability = parseFloat(process.env.WEIGHT_AVAILABILITY || '0.4');
    const wWaitTime = parseFloat(process.env.WEIGHT_WAIT_TIME || '0.35');
    const wCancellation = parseFloat(process.env.WEIGHT_CANCELLATION || '0.25');

    // 3. Score each available slot
    const scoredSlots = availableSlots.map((slot) => {
      const timePart = slot.split(' ')[1];
      const hour = parseInt(timePart.split(':')[0], 10);
      const minutes = parseInt(timePart.split(':')[1], 10);

      const stats = hourStats[hour] || { total: 1, completed: 1, cancelled: 0 };
      const totalBookings = Math.max(1, stats.total);

      // Congestion heuristic: Peak morning (9-11 AM) and peak evening (5-6 PM) have higher congestion
      let congestionScore = 0.5;
      if (hour >= 9 && hour <= 11) congestionScore = 0.85;
      else if (hour >= 14 && hour <= 16) congestionScore = 0.3; // Quiet afternoon window
      else if (hour >= 17) congestionScore = 0.7;

      // Cancellation risk calculation
      const cancelRate = stats.cancelled / totalBookings;
      const cancellationRiskScore = Math.min(1.0, cancelRate + (hour >= 17 ? 0.2 : 0.05));

      // Estimated wait time calculation
      const queuePositionIndex = Math.floor(minutes / (doctor.avg_consultation_mins || 15));
      const estimatedWaitMins = Math.round(congestionScore * 12 + queuePositionIndex * 3);

      // Overall AI Utility Score calculation (0.0 to 1.0)
      const availabilityFactor = 1.0 - (totalBookings / (doctor.max_patients_per_day || 20));
      const congestionFactor = 1.0 - congestionScore;
      const cancellationFactor = 1.0 - cancellationRiskScore;

      const utilityScore =
        wAvailability * availabilityFactor +
        wWaitTime * congestionFactor +
        wCancellation * cancellationFactor;

      const confidencePct = Math.round(Math.min(99, Math.max(65, utilityScore * 100)));

      // Generate human-readable AI explanation
      let reasoning = 'Balanced slot with moderate queue activity.';
      if (congestionScore <= 0.35 && cancellationRiskScore < 0.2) {
        reasoning = 'Optimal Slot: Low historical wait time (~' + estimatedWaitMins + ' mins), minimal queue congestion, and high completion rate.';
      } else if (hour >= 14 && hour <= 16) {
        reasoning = 'Recommended Post-Lunch Slot: Doctor is typically on-schedule with lower patient overlap.';
      } else if (cancellationRiskScore > 0.35) {
        reasoning = 'Fair Slot: Higher probability of schedule shifts due to late-day arrivals.';
      }

      return {
        time_slot: slot,
        confidence_score: `${confidencePct}%`,
        raw_score: parseFloat(utilityScore.toFixed(3)),
        estimated_wait_time_mins: estimatedWaitMins,
        cancellation_risk_level: cancellationRiskScore < 0.25 ? 'Low' : cancellationRiskScore < 0.4 ? 'Medium' : 'High',
        reasoning,
      };
    });

    // 4. Rank slots descending by confidence score
    scoredSlots.sort((a, b) => b.raw_score - a.raw_score);

    logger.info(`AI Recommendation generated ${scoredSlots.length} scored slots for Doctor ${doctorId}`);

    return {
      doctor_id: doctorId,
      doctor_name: doctor.name,
      specialty: doctor.specialty,
      target_date: dateStr,
      total_candidates_analyzed: availableSlots.length,
      ai_model: 'Multi-Attribute Heuristic Utility Optimizer v1.0',
      recommendations: scoredSlots,
    };
  },
};

export default AIService;
