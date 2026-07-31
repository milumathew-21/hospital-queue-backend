import SlotService from '../services/slotService.js';
import AIService from '../services/aiService.js';

export const SlotController = {
  // API 6: Get Available Slots
  async getAvailableSlots(req, res, next) {
    try {
      const { doctor_id } = req.params;
      const dateStr = req.query.date || new Date().toISOString().split('T')[0];
      const result = await SlotService.getAvailableSlots(doctor_id, dateStr);
      return res.status(200).json({
        status: 'success',
        message: 'Available time slots retrieved successfully.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // API 7: AI Slot Recommendation
  async getAIRecommendations(req, res, next) {
    try {
      const { doctor_id } = req.params;
      const targetDate = req.query.date || req.body?.date || new Date().toISOString().split('T')[0];
      const result = await AIService.getSlotRecommendations(doctor_id, targetDate);
      return res.status(200).json({
        status: 'success',
        message: 'AI slot recommendations generated based on historical booking patterns.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default SlotController;
