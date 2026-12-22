import { Router, Response } from 'express';
import { z } from 'zod';
import { Category } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody, validateObjectId } from '../middleware/validate';
import { PERMISSIONS } from '../models/Role';

const router = Router();

const createCategorySchema = z.object({
  name: z.string().min(1).max(200),
  type: z.enum(['income', 'expense']),
});

const updateCategorySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  isActive: z.boolean().optional(),
});

/**
 * GET /api/categories
 */
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.CATEGORIES_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { type, isActive } = req.query;
      const filter: any = { orgId: req.orgId };
      if (type) filter.type = type;
      if (isActive !== undefined) filter.isActive = isActive === 'true';

      const categories = await Category.find(filter).sort({ type: 1, name: 1 }).lean();
      res.json({ categories });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch categories' });
    }
  }
);

/**
 * POST /api/categories
 */
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateBody(createCategorySchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const category = await Category.create({ orgId: req.orgId, ...req.body });
      res.status(201).json({ category });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Category already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to create category' });
    }
  }
);

/**
 * PUT /api/categories/:id
 */
router.put(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateObjectId('id'),
  validateBody(updateCategorySchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const category = await Category.findOneAndUpdate(
        { _id: req.params.id, orgId: req.orgId },
        req.body,
        { new: true, runValidators: true }
      );
      if (!category) {
        res.status(404).json({ error: 'Category not found' });
        return;
      }
      res.json({ category });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Category name already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to update category' });
    }
  }
);

export default router;
