import { Router, Response } from 'express';
import { AuditLog } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { PERMISSIONS } from '../models/Role';

const router = Router();

/**
 * GET /api/audit-logs
 * Read-only immutable audit trail with pagination and filters
 */
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.AUDIT_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const {
        page = '1',
        limit = '25',
        entityType,
        entityId,
        action,
        userId,
        startDate,
        endDate,
      } = req.query as Record<string, string>;

      const filter: any = { orgId: req.orgId };

      if (entityType) filter.entityType = entityType;
      if (entityId) filter.entityId = entityId;
      if (action) filter.action = action;
      if (userId) filter.userId = userId;

      if (startDate || endDate) {
        filter.createdAt = {};
        if (startDate) filter.createdAt.$gte = new Date(startDate);
        if (endDate) filter.createdAt.$lte = new Date(endDate);
      }

      const pageNum = Math.max(1, parseInt(page, 10));
      const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
      const skip = (pageNum - 1) * limitNum;

      const [logs, total] = await Promise.all([
        AuditLog.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum)
          .populate('userId', 'name email')
          .lean(),
        AuditLog.countDocuments(filter),
      ]);

      res.json({
        auditLogs: logs,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch (error) {
      console.error('List audit logs error:', error);
      res.status(500).json({ error: 'Failed to fetch audit trail' });
    }
  }
);

export default router;
