const config = require('../config');
const { NOTIFICATION_MESSAGES, REQUEST_STATUS } = require('../utils/constants');
const { sendTextMessage } = require('./whatsapp.service');
const User = require('../models/User');
const { ROLES } = require('../utils/constants');

async function notifyVcOfficeNewRequest(visitor) {
  const message = [
    'New Visitor Request',
    '',
    `ID: ${visitor.visitorId}`,
    `Name: ${visitor.fullName}`,
    `Phone: ${visitor.phoneNumber}`,
    `Organization: ${visitor.organization}`,
    `Purpose: ${visitor.purposeOfVisit}`,
    `Person to See: ${visitor.personToSee}`,
    `Appointment: ${visitor.appointmentStatus ? 'Yes' : 'No'}`,
    '',
    'Status: Pending Review',
  ].join('\n');

  if (config.vcOfficePhone) {
    await sendTextMessage(config.vcOfficePhone, message);
  }

  const vcStaff = await User.find({ role: ROLES.VC_OFFICE, isActive: true, phone: { $exists: true, $ne: '' } });
  await Promise.all(vcStaff.map((user) => sendTextMessage(user.phone, message)));
}

async function notifySecurityDecision(visitor) {
  const statusMessage = NOTIFICATION_MESSAGES[visitor.requestStatus];
  if (!statusMessage) return;

  const message = [
    statusMessage,
    '',
    `Visitor ID: ${visitor.visitorId}`,
    `Name: ${visitor.fullName}`,
    visitor.officeComment ? `Comment: ${visitor.officeComment}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  await sendTextMessage(visitor.submittedByPhone, message);
}

async function notifySecurityStatusCheck(visitor) {
  const message = [
    `Request Status: ${visitor.requestStatus}`,
    '',
    `Visitor ID: ${visitor.visitorId}`,
    `Name: ${visitor.fullName}`,
    `Organization: ${visitor.organization}`,
    visitor.officeComment ? `Comment: ${visitor.officeComment}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  await sendTextMessage(visitor.submittedByPhone, message);
}

module.exports = {
  notifyVcOfficeNewRequest,
  notifySecurityDecision,
  notifySecurityStatusCheck,
  REQUEST_STATUS,
};
