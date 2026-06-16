const { validationResult } = require('express-validator');
const visitorService = require('../services/visitor.service');
const { REQUEST_STATUS, ROLES } = require('../utils/constants');

async function getPending(req, res) {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const result = await visitorService.getPendingRequests({ page, limit });
  res.json({ data: result });
}

async function search(req, res) {
  const { name, phoneNumber, organization, date, status, page, limit } = req.query;
  const result = await visitorService.searchVisitors({
    name,
    phoneNumber,
    organization,
    date,
    status,
    page: parseInt(page, 10) || 1,
    limit: parseInt(limit, 10) || 20,
  });
  res.json({ data: result });
}

async function getById(req, res) {
  const visitor = await visitorService.getVisitorById(req.params.visitorId);
  if (!visitor) {
    return res.status(404).json({ error: 'Visitor request not found' });
  }

  if (req.user.role === ROLES.SECURITY && visitor.submittedByPhone !== req.user.phone) {
    return res.status(403).json({ error: 'Access denied' });
  }

  res.json({ data: visitor });
}

async function updateStatus(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { status, officeComment } = req.body;

  try {
    const visitor = await visitorService.updateRequestStatus(
      req.params.visitorId,
      status,
      officeComment,
      req.user._id,
      req.ip
    );
    res.json({ data: visitor });
  } catch (err) {
    if (err.message === 'Visitor request not found') {
      return res.status(404).json({ error: err.message });
    }
    return res.status(400).json({ error: err.message });
  }
}

async function getMyRequests(req, res) {
  const phone = req.user.phone;
  if (!phone) {
    return res.status(400).json({ error: 'User phone number not configured' });
  }

  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const result = await visitorService.getRequestsBySecurityPhone(phone, { page, limit });
  res.json({ data: result });
}

async function getStatuses(req, res) {
  res.json({ data: Object.values(REQUEST_STATUS) });
}

module.exports = {
  getPending,
  search,
  getById,
  updateStatus,
  getMyRequests,
  getStatuses,
};
