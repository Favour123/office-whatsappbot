const ConversationState = require('../models/ConversationState');
const VisitorRequest = require('../models/VisitorRequest');
const User = require('../models/User');
const { CONVERSATION_STEPS, REQUEST_STATUS, ROLES } = require('../utils/constants');
const { generateVisitorId } = require('../utils/idGenerator');
const { sendTextMessage, sendInteractiveButtons } = require('./whatsapp.service');
const { notifyVcOfficeNewRequest } = require('./notification.service');
const { logAudit } = require('../middleware/audit.middleware');

const PROMPTS = {
  [CONVERSATION_STEPS.IDLE]: null,
  [CONVERSATION_STEPS.FULL_NAME]: 'Please enter the visitor\'s full name:',
  [CONVERSATION_STEPS.PHONE_NUMBER]: 'Please enter the visitor\'s phone number:',
  [CONVERSATION_STEPS.ORGANIZATION]: 'Please enter the visitor\'s organization:',
  [CONVERSATION_STEPS.PURPOSE]: 'Please enter the purpose of visit:',
  [CONVERSATION_STEPS.PERSON_TO_SEE]: 'Who does the visitor wish to see?',
  [CONVERSATION_STEPS.APPOINTMENT_STATUS]: 'Does the visitor have an appointment?',
  [CONVERSATION_STEPS.CONFIRM]: null,
};

async function getOrCreateState(phone) {
  let state = await ConversationState.findOne({ phone });
  if (!state) {
    state = await ConversationState.create({ phone, step: CONVERSATION_STEPS.IDLE, data: {} });
  }
  return state;
}

async function resetState(phone) {
  await ConversationState.findOneAndUpdate(
    { phone },
    { step: CONVERSATION_STEPS.IDLE, data: {} },
    { upsert: true }
  );
}

async function startRegistration(phone) {
  await ConversationState.findOneAndUpdate(
    { phone },
    { step: CONVERSATION_STEPS.FULL_NAME, data: {} },
    { upsert: true }
  );
  await sendTextMessage(phone, 'Welcome to VC Visitor Clearance System.\n\nLet\'s register a new visitor.\n\n' + PROMPTS[CONVERSATION_STEPS.FULL_NAME]);
}

function buildSummary(data) {
  return [
    'Please confirm the visitor details:',
    '',
    `Name: ${data.fullName}`,
    `Phone: ${data.phoneNumber}`,
    `Organization: ${data.organization}`,
    `Purpose: ${data.purposeOfVisit}`,
    `Person to See: ${data.personToSee}`,
    `Appointment: ${data.appointmentStatus ? 'Yes' : 'No'}`,
  ].join('\n');
}

async function submitVisitorRequest(phone, data) {
  const securityUser = await User.findOne({ phone, role: ROLES.SECURITY, isActive: true });

  const visitor = await VisitorRequest.create({
    visitorId: generateVisitorId(),
    fullName: data.fullName,
    phoneNumber: data.phoneNumber,
    organization: data.organization,
    purposeOfVisit: data.purposeOfVisit,
    personToSee: data.personToSee,
    appointmentStatus: data.appointmentStatus,
    requestStatus: REQUEST_STATUS.PENDING_REVIEW,
    submittedByPhone: phone,
    submittedByUser: securityUser?._id,
  });

  await logAudit({
    action: 'VISITOR_REQUEST_CREATED',
    entityType: 'VisitorRequest',
    entityId: visitor.visitorId,
    performedBy: securityUser?._id,
    performedByPhone: phone,
    details: { visitorId: visitor.visitorId },
  });

  await notifyVcOfficeNewRequest(visitor);
  await resetState(phone);

  await sendTextMessage(
    phone,
    `Visitor request submitted successfully.\n\nVisitor ID: ${visitor.visitorId}\nStatus: Pending Review\n\nReply STATUS ${visitor.visitorId} to check status later.`
  );

  return visitor;
}

async function handleAppointmentAnswer(state, phone, text) {
  const normalized = text.trim().toLowerCase();
  let appointmentStatus;

  if (['yes', 'y', '1'].includes(normalized)) {
    appointmentStatus = true;
  } else if (['no', 'n', '0'].includes(normalized)) {
    appointmentStatus = false;
  } else {
    await sendTextMessage(phone, 'Please reply Yes or No.');
    return;
  }

  state.data.appointmentStatus = appointmentStatus;
  state.step = CONVERSATION_STEPS.CONFIRM;
  await state.save();

  await sendInteractiveButtons(phone, buildSummary(state.data), [
    { id: 'confirm_yes', title: 'Confirm' },
    { id: 'confirm_no', title: 'Cancel' },
  ]);
}

async function handleConfirm(state, phone, text) {
  const normalized = text.trim().toLowerCase();

  if (['confirm_yes', 'yes', 'confirm', 'y'].includes(normalized)) {
    await submitVisitorRequest(phone, state.data);
    return;
  }

  if (['confirm_no', 'no', 'cancel', 'n'].includes(normalized)) {
    await resetState(phone);
    await sendTextMessage(phone, 'Registration cancelled. Reply NEW to start again.');
    return;
  }

  await sendTextMessage(phone, 'Please tap Confirm or Cancel.');
}

async function processStep(state, phone, text) {
  switch (state.step) {
    case CONVERSATION_STEPS.FULL_NAME:
      if (text.trim().length < 2) {
        await sendTextMessage(phone, 'Please enter a valid full name.');
        return;
      }
      state.data.fullName = text.trim();
      state.step = CONVERSATION_STEPS.PHONE_NUMBER;
      await state.save();
      await sendTextMessage(phone, PROMPTS[CONVERSATION_STEPS.PHONE_NUMBER]);
      break;

    case CONVERSATION_STEPS.PHONE_NUMBER:
      if (!/^\+?[\d\s-]{7,15}$/.test(text.trim())) {
        await sendTextMessage(phone, 'Please enter a valid phone number.');
        return;
      }
      state.data.phoneNumber = text.trim();
      state.step = CONVERSATION_STEPS.ORGANIZATION;
      await state.save();
      await sendTextMessage(phone, PROMPTS[CONVERSATION_STEPS.ORGANIZATION]);
      break;

    case CONVERSATION_STEPS.ORGANIZATION:
      state.data.organization = text.trim();
      state.step = CONVERSATION_STEPS.PURPOSE;
      await state.save();
      await sendTextMessage(phone, PROMPTS[CONVERSATION_STEPS.PURPOSE]);
      break;

    case CONVERSATION_STEPS.PURPOSE:
      state.data.purposeOfVisit = text.trim();
      state.step = CONVERSATION_STEPS.PERSON_TO_SEE;
      await state.save();
      await sendTextMessage(phone, PROMPTS[CONVERSATION_STEPS.PERSON_TO_SEE]);
      break;

    case CONVERSATION_STEPS.PERSON_TO_SEE:
      state.data.personToSee = text.trim();
      state.step = CONVERSATION_STEPS.APPOINTMENT_STATUS;
      await state.save();
      await sendInteractiveButtons(phone, PROMPTS[CONVERSATION_STEPS.APPOINTMENT_STATUS], [
        { id: 'appt_yes', title: 'Yes' },
        { id: 'appt_no', title: 'No' },
      ]);
      break;

    case CONVERSATION_STEPS.APPOINTMENT_STATUS:
      await handleAppointmentAnswer(state, phone, text.replace('appt_', ''));
      break;

    case CONVERSATION_STEPS.CONFIRM:
      await handleConfirm(state, phone, text);
      break;

    default:
      break;
  }
}

async function handleStatusCommand(phone, visitorId) {
  const visitor = await VisitorRequest.findOne({
    visitorId: visitorId.toUpperCase(),
    submittedByPhone: phone,
  });

  if (!visitor) {
    await sendTextMessage(phone, 'Visitor request not found. Check the ID and try again.');
    return;
  }

  const { notifySecurityStatusCheck } = require('./notification.service');
  await notifySecurityStatusCheck(visitor);
}

async function handleIncomingMessage(phone, messageText) {
  const text = (messageText || '').trim();
  const upper = text.toUpperCase();

  if (upper === 'NEW' || upper === 'START' || upper === 'REGISTER') {
    await startRegistration(phone);
    return;
  }

  if (upper.startsWith('STATUS')) {
    const parts = text.split(/\s+/);
    if (parts.length < 2) {
      await sendTextMessage(phone, 'Usage: STATUS <Visitor ID>\nExample: STATUS VCR-20250616-000142');
      return;
    }
    await handleStatusCommand(phone, parts[1]);
    return;
  }

  if (upper === 'HELP') {
    await sendTextMessage(
      phone,
      'VC Visitor Clearance System\n\nCommands:\nNEW - Register a visitor\nSTATUS <ID> - Check request status\nHELP - Show this message'
    );
    return;
  }

  const state = await getOrCreateState(phone);

  if (state.step === CONVERSATION_STEPS.IDLE) {
    await sendTextMessage(phone, 'Reply NEW to register a visitor, or HELP for commands.');
    return;
  }

  await processStep(state, phone, text);
}

module.exports = {
  handleIncomingMessage,
  startRegistration,
};
