const mongoose = require('mongoose');
const { CONVERSATION_STEPS } = require('../utils/constants');

const conversationStateSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },
    step: {
      type: String,
      enum: Object.values(CONVERSATION_STEPS),
      default: CONVERSATION_STEPS.IDLE,
    },
    data: {
      fullName: String,
      phoneNumber: String,
      organization: String,
      purposeOfVisit: String,
      personToSee: String,
      appointmentStatus: Boolean,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ConversationState', conversationStateSchema);
