const AuditLog = require('../models/AuditLog');

async function logAudit({ action, entityType, entityId, performedBy, performedByPhone, details, ipAddress }) {
  await AuditLog.create({
    action,
    entityType,
    entityId,
    performedBy,
    performedByPhone,
    details,
    ipAddress,
  });
}

function auditMiddleware(action, entityType) {
  return async (req, res, next) => {
    const originalJson = res.json.bind(res);

    res.json = async (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        try {
          await logAudit({
            action,
            entityType,
            entityId: body?.data?.visitorId || body?.data?._id || body?.data?.id,
            performedBy: req.user?._id,
            performedByPhone: req.body?.phone,
            details: { method: req.method, path: req.path, body: req.body },
            ipAddress: req.ip,
          });
        } catch (err) {
          console.error('Audit log failed:', err.message);
        }
      }
      return originalJson(body);
    };

    next();
  };
}

module.exports = { logAudit, auditMiddleware };
