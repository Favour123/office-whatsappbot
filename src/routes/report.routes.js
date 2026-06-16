const { Router } = require('express');
const { query } = require('express-validator');
const reportController = require('../controllers/report.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');
const { ROLES } = require('../utils/constants');

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.VC_OFFICE, ROLES.ADMIN));

router.get('/dashboard', reportController.dashboard);

router.get('/daily', [query('date').optional().isISO8601()], reportController.daily);

router.get('/weekly', [query('date').optional().isISO8601()], reportController.weekly);

router.get('/monthly', [query('date').optional().isISO8601()], reportController.monthly);

router.get(
  '/export/csv',
  [query('period').optional().isIn(['daily', 'weekly', 'monthly']), query('date').optional().isISO8601()],
  reportController.exportCsv
);

router.get(
  '/export/excel',
  [query('period').optional().isIn(['daily', 'weekly', 'monthly']), query('date').optional().isISO8601()],
  reportController.exportExcel
);

module.exports = router;
