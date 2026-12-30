const { ActivityLog } = require('../models/ActivityLog');

/**
 * Records non-sensitive audit events into MongoDB.
 * Failures are logged rather than blocking the primary user operation.
 */
async function logActivity({
  actor,
  project = null,
  entityType,
  entityId = null,
  action,
  summary,
  metadata = {},
}) {
  try {
    if (!actor || !entityType || !action || !summary) return null;
    return await ActivityLog.create({
      actor,
      project,
      entityType,
      entityId,
      action,
      summary,
      metadata,
    });
  } catch (err) {
    console.error('[ActivityLog] Failed to record activity:', err.message);
    return null;
  }
}

module.exports = { logActivity };
