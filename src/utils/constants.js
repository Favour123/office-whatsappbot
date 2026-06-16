const ROLES = {
  SECURITY: 'security',
  VC_OFFICE: 'vc_office',
  ADMIN: 'admin',
};

const REQUEST_STATUS = {
  PENDING_REVIEW: 'Pending Review',
  APPROVED: 'Approved',
  WAITING: 'Waiting',
  REJECTED: 'Rejected',
  RESCHEDULED: 'Rescheduled',
};

const CONVERSATION_STEPS = {
  IDLE: 'idle',
  FULL_NAME: 'full_name',
  PHONE_NUMBER: 'phone_number',
  ORGANIZATION: 'organization',
  PURPOSE: 'purpose',
  PERSON_TO_SEE: 'person_to_see',
  APPOINTMENT_STATUS: 'appointment_status',
  CONFIRM: 'confirm',
};

const NOTIFICATION_MESSAGES = {
  [REQUEST_STATUS.APPROVED]: 'APPROVED\n\nVisitor approved for access.',
  [REQUEST_STATUS.WAITING]: 'WAITING\n\nVisitor should remain at reception.',
  [REQUEST_STATUS.REJECTED]: 'REJECTED\n\nVisitor is not approved for access.',
  [REQUEST_STATUS.RESCHEDULED]: 'RESCHEDULED\n\nVisitor should schedule another appointment.',
};

module.exports = {
  ROLES,
  REQUEST_STATUS,
  CONVERSATION_STEPS,
  NOTIFICATION_MESSAGES,
};
