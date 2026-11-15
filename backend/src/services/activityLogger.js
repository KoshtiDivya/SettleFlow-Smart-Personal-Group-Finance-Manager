import ActivityLog from '../models/ActivityLog.js';

/**
 * Record an audit log entry for group activities
 * @param {Object} params
 * @param {string|ObjectId} params.groupId
 * @param {string|ObjectId} params.actorId
 * @param {string} params.action
 * @param {string} params.summary
 * @param {Object} [params.metadata]
 */
export const logGroupActivity = async ({
  groupId,
  actorId,
  action,
  summary,
  metadata = {},
}) => {
  try {
    return await ActivityLog.create({
      groupId,
      actorId,
      action,
      summary: summary.trim(),
      metadata,
    });
  } catch (error) {
    console.error('Failed to write activity log:', error.message);
    // Non-fatal: do not block the primary business transaction
    return null;
  }
};

export default logGroupActivity;

