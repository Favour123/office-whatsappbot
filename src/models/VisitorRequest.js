const mongoose = require('mongoose');
const { REQUEST_STATUS } = require('../utils/constants');

const visitorRequestSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true, index: true },
    phoneNumber: { type: String, required: true, trim: true, index: true },
    organization: { type: String, required: true, trim: true, index: true },
    purposeOfVisit: { type: String, required: true, trim: true },
    personToSee: { type: String, required: true, trim: true },
    appointmentStatus: { type: Boolean, required: true },
    requestStatus: {
      type: String,
      enum: Object.values(REQUEST_STATUS),
      default: REQUEST_STATUS.PENDING_REVIEW,
      index: true,
    },
    officeComment: { type: String, trim: true, default: '' },
    submittedByPhone: { type: String, required: true, index: true },
    submittedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    dateReviewed: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

visitorRequestSchema.virtual('dateCreated').get(function dateCreated() {
  return this.createdAt;
});

visitorRequestSchema.virtual('timeCreated').get(function timeCreated() {
  return this.createdAt;
});

visitorRequestSchema.set('toJSON', { virtuals: true });
visitorRequestSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('VisitorRequest', visitorRequestSchema);
