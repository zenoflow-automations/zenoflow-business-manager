import { Router, Response } from 'express';
import { z } from 'zod';
import { Project, Transaction } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody, validateObjectId } from '../middleware/validate';
import { PERMISSIONS } from '../models/Role';
import { createAuditLog } from '../utils/audit';

const router = Router();

const createProjectSchema = z.object({
  clientId: z.string().min(1),
  name: z.string().min(1).max(300),
  type: z.string().max(100).optional(),
  agreedPricePaise: z.number().int().min(0).default(0),
  startDate: z.string().transform((s) => new Date(s)).optional(),
  expectedCompletion: z.string().transform((s) => new Date(s)).optional(),
  status: z.enum(['planning', 'in_progress', 'on_hold', 'completed', 'cancelled']).default('planning'),
  description: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
});

const updateProjectSchema = z.object({
  name: z.string().min(1).max(300).optional(),
  type: z.string().max(100).optional(),
  agreedPricePaise: z.number().int().min(0).optional(),
  startDate: z.string().transform((s) => new Date(s)).optional(),
  expectedCompletion: z.string().transform((s) => new Date(s)).optional(),
  actualCompletion: z.string().transform((s) => new Date(s)).optional(),
  status: z.enum(['planning', 'in_progress', 'on_hold', 'completed', 'cancelled']).optional(),
  description: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
  isActive: z.boolean().optional(),
});

/**
 * GET /api/projects
 */
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.PROJECTS_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { clientId, status, search } = req.query;
      const filter: any = { orgId: req.orgId };

      if (clientId) filter.clientId = clientId;
      if (status) filter.status = status;
      if (search) {
        filter.name = { $regex: search, $options: 'i' };
      }

      const projects = await Project.find(filter)
        .populate('clientId', 'name')
        .sort({ createdAt: -1 })
        .lean();

      res.json({ projects });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch projects' });
    }
  }
);

/**
 * GET /api/projects/:id
 * Returns project with full financial summary.
 */
router.get(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.PROJECTS_VIEW),
  validateObjectId('id'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const project = await Project.findOne({
        _id: req.params.id,
        orgId: req.orgId,
      }).populate('clientId', 'name email phone');

      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }

      // Calculate financial summary from transactions
      const financials = await Transaction.aggregate([
        {
          $match: {
            orgId: project.orgId,
            projectId: project._id,
            isVoided: false,
            type: { $in: ['income', 'expense'] },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: 'categoryId',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: null,
            totalIncomePaise: {
              $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amountPaise', 0] },
            },
            totalExpensePaise: {
              $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amountPaise', 0] },
            },
            developerCostsPaise: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$type', 'expense'] }, { $eq: ['$category.name', 'Developer Payments'] }] },
                  '$amountPaise',
                  0,
                ],
              },
            },
            domainHostingPaise: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$type', 'expense'] }, { $eq: ['$category.name', 'Domain & Hosting'] }] },
                  '$amountPaise',
                  0,
                ],
              },
            },
          },
        },
      ]);

      const fin = financials[0] || {
        totalIncomePaise: 0,
        totalExpensePaise: 0,
        developerCostsPaise: 0,
        domainHostingPaise: 0,
      };

      const summary = {
        contractValuePaise: project.agreedPricePaise,
        totalRevenuePaise: fin.totalIncomePaise,
        paymentsReceivedPaise: fin.totalIncomePaise,
        outstandingDuesPaise: project.agreedPricePaise - fin.totalIncomePaise,
        developerCostsPaise: fin.developerCostsPaise,
        domainHostingPaise: fin.domainHostingPaise,
        otherExpensesPaise: fin.totalExpensePaise - fin.developerCostsPaise - fin.domainHostingPaise,
        totalCostsPaise: fin.totalExpensePaise,
        estimatedProfitPaise: fin.totalIncomePaise - fin.totalExpensePaise,
        profitMarginPercent:
          fin.totalIncomePaise > 0
            ? Math.round(((fin.totalIncomePaise - fin.totalExpensePaise) / fin.totalIncomePaise) * 100)
            : 0,
      };

      res.json({ project, financialSummary: summary });
    } catch (error) {
      console.error('Get project error:', error);
      res.status(500).json({ error: 'Failed to fetch project' });
    }
  }
);

/**
 * POST /api/projects
 */
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.PROJECTS_MANAGE),
  validateBody(createProjectSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const project = await Project.create({ orgId: req.orgId, ...req.body });
      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'project',
        entityId: project._id,
        action: 'create',
        changes: { name: { to: project.name } },
      });
      const populated = await Project.findById(project._id).populate('clientId', 'name');
      res.status(201).json({ project: populated });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Project name already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to create project' });
    }
  }
);

/**
 * PUT /api/projects/:id
 */
router.put(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.PROJECTS_MANAGE),
  validateObjectId('id'),
  validateBody(updateProjectSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const project = await Project.findOneAndUpdate(
        { _id: req.params.id, orgId: req.orgId },
        req.body,
        { new: true, runValidators: true }
      ).populate('clientId', 'name');
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      res.json({ project });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Project name already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to update project' });
    }
  }
);

export default router;
