import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, Organization, Role, FOUNDER_PERMISSIONS, Category, DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '../models';
import { AuthRequest, authenticate, generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { authLimiter } from '../middleware/rateLimiter';
import { createAuditLog } from '../utils/audit';
import { Types } from 'mongoose';

const router = Router();

// Schemas
const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
});

const bootstrapSchema = z.object({
  organizationName: z.string().min(1).max(200),
  name: z.string().min(1).max(200),
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  phone: z.string().max(20).optional(),
});

/**
 * POST /api/auth/bootstrap
 * Create the initial organization and founder account.
 * Only works when ALLOW_FOUNDER_BOOTSTRAP is true.
 */
router.post(
  '/bootstrap',
  authLimiter,
  validateBody(bootstrapSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (process.env.ALLOW_FOUNDER_BOOTSTRAP !== 'true') {
        res.status(403).json({ error: 'Founder bootstrap is disabled' });
        return;
      }

      // Check if any org already exists
      const existingOrg = await Organization.findOne();
      if (existingOrg) {
        res.status(409).json({ error: 'Organization already exists. Bootstrap is a one-time operation.' });
        return;
      }

      const { organizationName, name, email, password, phone } = req.body;

      // Create organization
      const org = await Organization.create({ name: organizationName });

      // Create founder role
      const founderRole = await Role.create({
        orgId: org._id,
        name: 'Founder',
        permissions: FOUNDER_PERMISSIONS,
        isSystem: true,
      });

      // Create finance role
      await Role.create({
        orgId: org._id,
        name: 'Finance',
        permissions: FOUNDER_PERMISSIONS.filter(p => !p.startsWith('team.') && !p.startsWith('settings.')),
        isSystem: true,
      });

      // Create team member role
      await Role.create({
        orgId: org._id,
        name: 'Team Member',
        permissions: ['dashboard.view', 'projects.view', 'clients.view'],
        isSystem: true,
      });

      // Hash password
      const passwordHash = await bcrypt.hash(password, 12);

      // Create founder user
      const user = await User.create({
        orgId: org._id,
        email,
        passwordHash,
        name,
        phone,
        roleId: founderRole._id,
        isActive: true,
      });

      // Seed default categories
      const categoryDocs = [
        ...DEFAULT_EXPENSE_CATEGORIES.map((name) => ({
          orgId: org._id,
          name,
          type: 'expense' as const,
          isDefault: true,
        })),
        ...DEFAULT_INCOME_CATEGORIES.map((name) => ({
          orgId: org._id,
          name,
          type: 'income' as const,
          isDefault: true,
        })),
      ];
      await Category.insertMany(categoryDocs);

      // Generate tokens
      const tokenPayload = { userId: user._id.toString(), orgId: org._id.toString() };
      const accessToken = generateAccessToken(tokenPayload);
      const refreshToken = generateRefreshToken(tokenPayload);

      // Store refresh token hash
      user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
      await user.save();

      // Set cookies
      res.cookie('accessToken', accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000,
      });

      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/api/auth',
      });

      await createAuditLog({
        orgId: org._id,
        userId: user._id,
        entityType: 'organization',
        entityId: org._id,
        action: 'create',
        changes: { name: { to: organizationName } },
      });

      res.status(201).json({
        message: 'Organization and founder account created successfully',
        accessToken,
        refreshToken,
        user: user.toJSON(),
        organization: org,
      });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Email already exists' });
        return;
      }
      console.error('Bootstrap error:', error);
      res.status(500).json({ error: 'Bootstrap failed' });
    }
  }
);

/**
 * POST /api/auth/login
 */
router.post(
  '/login',
  authLimiter,
  validateBody(loginSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { email, password } = req.body;

      const user = await User.findOne({ email: email.toLowerCase(), isActive: true });
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }

      const validPassword = await bcrypt.compare(password, user.passwordHash);
      if (!validPassword) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }

      const tokenPayload = { userId: user._id.toString(), orgId: user.orgId.toString() };
      const accessToken = generateAccessToken(tokenPayload);
      const refreshToken = generateRefreshToken(tokenPayload);

      // Store refresh token hash
      user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
      user.lastLoginAt = new Date();
      await user.save();

      res.cookie('accessToken', accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000,
      });

      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/api/auth',
      });

      await createAuditLog({
        orgId: user.orgId,
        userId: user._id,
        entityType: 'user',
        entityId: user._id,
        action: 'login',
        ipAddress: req.ip,
      });

      res.json({
        accessToken,
        refreshToken,
        user: user.toJSON(),
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  }
);

/**
 * POST /api/auth/refresh
 */
router.post('/refresh', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) {
      res.status(401).json({ error: 'Refresh token required' });
      return;
    }

    const payload = verifyRefreshToken(token);
    const user = await User.findOne({
      _id: payload.userId,
      orgId: payload.orgId,
      isActive: true,
    });

    if (!user || !user.refreshTokenHash) {
      res.status(401).json({ error: 'Invalid refresh token' });
      return;
    }

    const validRefresh = await bcrypt.compare(token, user.refreshTokenHash);
    if (!validRefresh) {
      res.status(401).json({ error: 'Invalid refresh token' });
      return;
    }

    const tokenPayload = { userId: user._id.toString(), orgId: user.orgId.toString() };
    const accessToken = generateAccessToken(tokenPayload);
    const newRefreshToken = generateRefreshToken(tokenPayload);

    user.refreshTokenHash = await bcrypt.hash(newRefreshToken, 10);
    await user.save();

    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
    });

    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/auth',
    });

    res.json({ accessToken, refreshToken: newRefreshToken });
  } catch (error) {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user) {
      req.user.refreshTokenHash = undefined;
      await req.user.save();
    }

    res.clearCookie('accessToken');
    res.clearCookie('refreshToken', { path: '/api/auth' });
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Logout failed' });
  }
});

/**
 * GET /api/auth/me
 */
router.get('/me', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user!._id).populate('roleId');
    const org = await Organization.findById(req.orgId);
    res.json({ user: user?.toJSON(), organization: org });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

/**
 * GET /api/auth/bootstrap-status
 */
router.get('/bootstrap-status', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const orgExists = await Organization.findOne();
    res.json({
      bootstrapRequired: !orgExists,
      bootstrapAllowed: process.env.ALLOW_FOUNDER_BOOTSTRAP === 'true',
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to check bootstrap status' });
  }
});

export default router;
