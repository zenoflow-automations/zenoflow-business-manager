import { Router, Response } from 'express';
import { z } from 'zod';
import { Client } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody, validateObjectId } from '../middleware/validate';
import { PERMISSIONS } from '../models/Role';
import { createAuditLog } from '../utils/audit';

const router = Router();

const createClientSchema = z.object({
  name: z.string().min(1).max(300),
  contactPerson: z.string().max(200).optional(),
  phone: z.string().max(20).optional(),
  email: z.string().email().max(255).optional().or(z.literal('')),
  address: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
});

const updateClientSchema = z.object({
  name: z.string().min(1).max(300).optional(),
  contactPerson: z.string().max(200).optional(),
  phone: z.string().max(20).optional(),
  email: z.string().email().max(255).optional().or(z.literal('')),
  address: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
  isActive: z.boolean().optional(),
});

/**
 * GET /api/clients
 */
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.CLIENTS_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { search, isActive } = req.query;
      const filter: any = { orgId: req.orgId };

      if (isActive !== undefined) filter.isActive = isActive === 'true';
      if (search) {
        filter.$or = [
          { name: { $regex: search, $options: 'i' } },
          { contactPerson: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
        ];
      }

      const clients = await Client.find(filter).sort({ name: 1 }).lean();
      res.json({ clients });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch clients' });
    }
  }
);

/**
 * GET /api/clients/:id
 */
router.get(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.CLIENTS_VIEW),
  validateObjectId('id'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const client = await Client.findOne({ _id: req.params.id, orgId: req.orgId });
      if (!client) {
        res.status(404).json({ error: 'Client not found' });
        return;
      }
      res.json({ client });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch client' });
    }
  }
);

/**
 * POST /api/clients
 */
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.CLIENTS_MANAGE),
  validateBody(createClientSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const client = await Client.create({ orgId: req.orgId, ...req.body });
      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'client',
        entityId: client._id,
        action: 'create',
        changes: { name: { to: client.name } },
      });
      res.status(201).json({ client });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Client name already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to create client' });
    }
  }
);

/**
 * PUT /api/clients/:id
 */
router.put(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.CLIENTS_MANAGE),
  validateObjectId('id'),
  validateBody(updateClientSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const client = await Client.findOneAndUpdate(
        { _id: req.params.id, orgId: req.orgId },
        req.body,
        { new: true, runValidators: true }
      );
      if (!client) {
        res.status(404).json({ error: 'Client not found' });
        return;
      }
      res.json({ client });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Client name already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to update client' });
    }
  }
);

export default router;
