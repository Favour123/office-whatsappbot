const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const config = require('../config');
const User = require('../models/User');
const { ROLES } = require('../utils/constants');
const { logAudit } = require('../middleware/audit.middleware');

async function login(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  if (!user || !user.isActive) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const valid = await user.comparePassword(password);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ userId: user._id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });

  await logAudit({
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id.toString(),
    performedBy: user._id,
    ipAddress: req.ip,
  });

  res.json({
    data: {
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone },
    },
  });
}

async function register(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { name, email, password, role, phone } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({ error: 'Email already registered' });
  }

  const user = await User.create({ name, email, password, role, phone });

  await logAudit({
    action: 'USER_CREATED',
    entityType: 'User',
    entityId: user._id.toString(),
    performedBy: req.user._id,
    details: { role, email },
    ipAddress: req.ip,
  });

  res.status(201).json({ data: user });
}

async function getProfile(req, res) {
  res.json({ data: req.user });
}

module.exports = { login, register, getProfile, ROLES };
