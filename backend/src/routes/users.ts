import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, Role } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody, validateObjectId } from '../middleware/validate';
import { PERMISSIONS } from '../models/Role';
import { createAuditLog } from '../utils/audit';

const router = Router();

const createUserSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  phone: z.string().max(20).optional(),
  roleId: z.string().min(1, 'Role is required'),
});

const updateUserSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  phone: z.string().max(20).optional(),
  roleId: z.string().optional(),
  isActive: z.boolean().optional(),
});

/**
 * GET /api/users
 * List all users within organization
 */
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.TEAM_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const users = await User.find({ orgId: req.orgId })
        .populate('roleId', 'name permissions isSystem')
        .select('-passwordHash')
        .sort({ createdAt: -1 })
        .lean();

      res.json({ users });
    } catch (error) {
      console.error('List users error:', error);
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  }
);

/**
 * GET /api/users/roles
 * List available roles in organization
 */
router.get(
  '/roles',
  authenticate,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const roles = await Role.find({ orgId: req.orgId }).sort({ name: 1 }).lean();
      res.json({ roles });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch roles' });
    }
  }
);

/**
 * POST /api/users
 * Add user / staff member to organization
 */
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.TEAM_MANAGE),
  validateBody(createUserSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { name, email, password, phone, roleId } = req.body;

      const existingUser = await User.findOne({ email: email.toLowerCase() });
      if (existingUser) {
        res.status(409).json({ error: 'Email already registered' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({
        orgId: req.orgId,
        name,
        email: email.toLowerCase(),
        passwordHash,
        phone,
        roleId,
        isActive: true,
      });

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'user',
        entityId: user._id,
        action: 'create',
        changes: { email: { to: user.email }, name: { to: user.name } },
      });

      const userSafe = await User.findById(user._id)
        .populate('roleId', 'name permissions')
        .select('-passwordHash')
        .lean();

      res.status(201).json({ user: userSafe });
    } catch (error) {
      console.error('Create user error:', error);
      res.status(500).json({ error: 'Failed to create user' });
    }
  }
);

/**
 * PUT /api/users/:id
 */
router.put(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.TEAM_MANAGE),
  validateObjectId('id'),
  validateBody(updateUserSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const user = await User.findOne({ _id: req.params.id, orgId: req.orgId });
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      if (req.body.name) user.name = req.body.name;
      if (req.body.phone !== undefined) user.phone = req.body.phone;
      if (req.body.isActive !== undefined) user.isActive = req.body.isActive;
      if (req.body.roleId) user.roleId = req.body.roleId;

      await user.save();

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'user',
        entityId: user._id,
        action: 'update',
        changes: { name: { to: user.name }, isActive: { to: user.isActive } },
      });

      const userSafe = await User.findById(user._id)
        .populate('roleId', 'name permissions')
        .select('-passwordHash')
        .lean();

      res.json({ user: userSafe });
    } catch (error) {
      console.error('Update user error:', error);
      res.status(500).json({ error: 'Failed to update user' });
    }
  }
);

export default router;
