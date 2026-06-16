const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { validationResult } = require('express-validator');
const { logAudit } = require('../middleware/audit.middleware');

async function listUsers(req, res) {
  const { role, isActive, page = 1, limit = 20 } = req.query;
  const filter = {};

  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit, 10)),
    User.countDocuments(filter),
  ]);

  res.json({
    data: {
      users,
      pagination: { page: parseInt(page, 10), limit: parseInt(limit, 10), total, pages: Math.ceil(total / limit) },
    },
  });
}

async function updateUser(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const user = await User.findById(req.params.userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const { name, role, phone, isActive } = req.body;
  if (name !== undefined) user.name = name;
  if (role !== undefined) user.role = role;
  if (phone !== undefined) user.phone = phone;
  if (isActive !== undefined) user.isActive = isActive;

  await user.save();

  await logAudit({
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: user._id.toString(),
    performedBy: req.user._id,
    details: { name, role, phone, isActive },
    ipAddress: req.ip,
  });

  res.json({ data: user });
}

async function getAuditLogs(req, res) {
  const { action, entityType, page = 1, limit = 50 } = req.query;
  const filter = {};

  if (action) filter.action = action;
  if (entityType) filter.entityType = entityType;

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10))
      .populate('performedBy', 'name email role'),
    AuditLog.countDocuments(filter),
  ]);

  res.json({
    data: {
      logs,
      pagination: { page: parseInt(page, 10), limit: parseInt(limit, 10), total, pages: Math.ceil(total / limit) },
    },
  });
}

module.exports = { listUsers, updateUser, getAuditLogs };
