const { Router } = require('express');
const { body, query } = require('express-validator');
const visitorController = require('../controllers/visitor.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');
const { ROLES, REQUEST_STATUS } = require('../utils/constants');
const visitorService = require('../services/visitor.service');

const router = Router();

router.use(authenticate);

router.get(
  '/pending',
  authorize(ROLES.VC_OFFICE, ROLES.ADMIN),
  visitorController.getPending
);

router.get(
  '/search',
  authorize(ROLES.VC_OFFICE, ROLES.ADMIN),
  [
    query('name').optional().trim(),
    query('phoneNumber').optional().trim(),
    query('organization').optional().trim(),
    query('date').optional().isISO8601(),
    query('status').optional().isIn(Object.values(REQUEST_STATUS)),
  ],
  visitorController.search
);

router.get('/statuses', visitorController.getStatuses);

router.get(
  '/my-requests',
  authorize(ROLES.SECURITY),
  visitorController.getMyRequests
);

router.get(
  '/:visitorId',
  authorize(ROLES.VC_OFFICE, ROLES.ADMIN, ROLES.SECURITY),
  visitorController.getById
);

router.patch(
  '/:visitorId/status',
  authorize(ROLES.VC_OFFICE, ROLES.ADMIN),
  [
    body('status').isIn(visitorService.REVIEWABLE_STATUSES),
    body('officeComment').optional().trim(),
  ],
  visitorController.updateStatus
);

module.exports = router;
