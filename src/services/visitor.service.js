const VisitorRequest = require('../models/VisitorRequest');
const { REQUEST_STATUS } = require('../utils/constants');
const { notifySecurityDecision } = require('./notification.service');
const { logAudit } = require('../middleware/audit.middleware');

const REVIEWABLE_STATUSES = [
  REQUEST_STATUS.APPROVED,
  REQUEST_STATUS.WAITING,
  REQUEST_STATUS.REJECTED,
  REQUEST_STATUS.RESCHEDULED,
];

async function createVisitorRequest(data, submittedByPhone, submittedByUser) {
  const { generateVisitorId } = require('../utils/idGenerator');
  return VisitorRequest.create({
    visitorId: generateVisitorId(),
    ...data,
    requestStatus: REQUEST_STATUS.PENDING_REVIEW,
    submittedByPhone,
    submittedByUser,
  });
}

async function getPendingRequests({ page = 1, limit = 20 } = {}) {
  const skip = (page - 1) * limit;
  const filter = { requestStatus: REQUEST_STATUS.PENDING_REVIEW };

  const [requests, total] = await Promise.all([
    VisitorRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reviewedBy', 'name email'),
    VisitorRequest.countDocuments(filter),
  ]);

  return {
    requests: requests.map(formatPendingItem),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

function formatPendingItem(req) {
  return {
    visitorId: req.visitorId,
    fullName: req.fullName,
    organization: req.organization,
    appointmentStatus: req.appointmentStatus,
    timeSubmitted: req.createdAt,
    phoneNumber: req.phoneNumber,
    purposeOfVisit: req.purposeOfVisit,
    personToSee: req.personToSee,
  };
}

async function searchVisitors({ name, phoneNumber, organization, date, status, page = 1, limit = 20 }) {
  const filter = {};

  if (name) filter.fullName = { $regex: name, $options: 'i' };
  if (phoneNumber) filter.phoneNumber = { $regex: phoneNumber, $options: 'i' };
  if (organization) filter.organization = { $regex: organization, $options: 'i' };
  if (status) filter.requestStatus = status;

  if (date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    filter.createdAt = { $gte: start, $lte: end };
  }

  const skip = (page - 1) * limit;
  const [requests, total] = await Promise.all([
    VisitorRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reviewedBy', 'name email'),
    VisitorRequest.countDocuments(filter),
  ]);

  return { requests, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

async function getVisitorById(visitorId) {
  return VisitorRequest.findOne({ visitorId: visitorId.toUpperCase() }).populate('reviewedBy', 'name email');
}

async function updateRequestStatus(visitorId, status, officeComment, reviewedBy, ipAddress) {
  if (!REVIEWABLE_STATUSES.includes(status)) {
    throw new Error(`Invalid status. Must be one of: ${REVIEWABLE_STATUSES.join(', ')}`);
  }

  const visitor = await VisitorRequest.findOne({ visitorId: visitorId.toUpperCase() });
  if (!visitor) {
    throw new Error('Visitor request not found');
  }

  visitor.requestStatus = status;
  visitor.officeComment = officeComment || '';
  visitor.dateReviewed = new Date();
  visitor.reviewedBy = reviewedBy;
  await visitor.save();

  await logAudit({
    action: 'VISITOR_STATUS_UPDATED',
    entityType: 'VisitorRequest',
    entityId: visitor.visitorId,
    performedBy: reviewedBy,
    details: { status, officeComment },
    ipAddress,
  });

  await notifySecurityDecision(visitor);

  return visitor.populate('reviewedBy', 'name email');
}

async function getRequestsBySecurityPhone(phone, { page = 1, limit = 20 } = {}) {
  const skip = (page - 1) * limit;
  const filter = { submittedByPhone: phone };

  const [requests, total] = await Promise.all([
    VisitorRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    VisitorRequest.countDocuments(filter),
  ]);

  return { requests, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

module.exports = {
  createVisitorRequest,
  getPendingRequests,
  searchVisitors,
  getVisitorById,
  updateRequestStatus,
  getRequestsBySecurityPhone,
  REVIEWABLE_STATUSES,
};
