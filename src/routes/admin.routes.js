const { Router } = require('express');
const { body, query } = require('express-validator');
const adminController = require('../controllers/admin.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');
const { ROLES } = require('../utils/constants');

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.ADMIN));

router.get(
  '/users',
  [query('role').optional().isIn(Object.values(ROLES)), query('isActive').optional().isBoolean()],
  adminController.listUsers
);

router.patch(
  '/users/:userId',
  [
    body('name').optional().trim().notEmpty(),
    body('role').optional().isIn(Object.values(ROLES)),
    body('phone').optional().trim(),
    body('isActive').optional().isBoolean(),
  ],
  adminController.updateUser
);

router.get(
  '/audit-logs',
  [query('action').optional().trim(), query('entityType').optional().trim()],
  adminController.getAuditLogs
);

module.exports = router;
