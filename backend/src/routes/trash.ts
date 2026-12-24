import { Router, Response } from 'express';
import { Types } from 'mongoose';
import { AuthRequest, authenticate } from '../middleware/auth';
import { TrashItem, TrashEntityType } from '../models/TrashItem';
import { Account, Client, Project, Invoice, Transaction } from '../models';
import { createAuditLog } from '../utils/audit';

const router = Router();
router.use(authenticate);

function getModel(entityType: TrashEntityType) {
  switch (entityType) {
    case 'account':
      return Account;
    case 'client':
      return Client;
    case 'project':
      return Project;
    case 'invoice':
      return Invoice;
    case 'transaction':
      return Transaction;
    default:
      return null;
  }
}

/**
 * GET /api/trash
 * List all soft-deleted items for the organization (auto-purged after 7 days via TTL).
 */
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const orgId = new Types.ObjectId(req.user!.orgId);
    const items = await TrashItem.find({ orgId })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ items });
  } catch (error) {
    console.error('Fetch trash error:', error);
    res.status(500).json({ error: 'Failed to load deleted bin' });
  }
});

/**
 * POST /api/trash/move
 * Move any supported entity (account, client, project, invoice, transaction) into the 7-day bin.
 */
router.post('/move', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const orgId = new Types.ObjectId(req.user!.orgId);
    const userId = new Types.ObjectId(req.user!._id);
    const { entityType, entityId, label } = req.body as {
      entityType: TrashEntityType;
      entityId: string;
      label?: string;
    };

    const Model = getModel(entityType);
    if (!Model || !Types.ObjectId.isValid(entityId)) {
      res.status(400).json({ error: 'Invalid entityType or entityId' });
      return;
    }

    const doc = await (Model as any).findOne({ _id: new Types.ObjectId(entityId), orgId }).lean();
    if (!doc) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    const displayLabel =
      label ||
      doc.name ||
      doc.invoiceNumber ||
      doc.description ||
      `${entityType} #${entityId.slice(-6)}`;

    const trashItem = await TrashItem.create({
      orgId,
      entityType,
      entityId,
      label: displayLabel,
      data: doc,
      deletedBy: userId,
      deletedByName: req.user!.name || req.user!.email,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    await (Model as any).deleteOne({ _id: new Types.ObjectId(entityId), orgId });

    await createAuditLog({
      orgId,
      userId,
      action: 'delete',
      entityType,
      entityId: new Types.ObjectId(entityId),
      changes: { label: { from: displayLabel, to: 'Moved to Deleted Bin (7 days)' } },
    });

    res.status(201).json({ item: trashItem });
  } catch (error) {
    console.error('Move to trash error:', error);
    res.status(500).json({ error: 'Failed to move item to deleted bin' });
  }
});

/**
 * POST /api/trash/:id/restore
 * Restore a soft-deleted item from the bin back to its original collection.
 */
router.post('/:id/restore', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const orgId = new Types.ObjectId(req.user!.orgId);
    const userId = new Types.ObjectId(req.user!._id);
    const id = req.params.id;

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid trash item ID' });
      return;
    }

    const trashItem = await TrashItem.findOne({ _id: new Types.ObjectId(id), orgId }).lean();
    if (!trashItem) {
      res.status(404).json({ error: 'Item not found in bin' });
      return;
    }

    const Model = getModel(trashItem.entityType);
    if (!Model) {
      res.status(400).json({ error: 'Unsupported entity type' });
      return;
    }

    // Re-insert directly to preserve original _id and references
    await (Model as any).collection.insertOne(trashItem.data);
    await TrashItem.deleteOne({ _id: new Types.ObjectId(id), orgId });

    await createAuditLog({
      orgId,
      userId,
      action: 'restore',
      entityType: trashItem.entityType,
      entityId: new Types.ObjectId(trashItem.entityId),
      changes: { label: { from: 'Deleted Bin', to: trashItem.label } },
    });

    res.json({ restored: true, label: trashItem.label });
  } catch (error: any) {
    console.error('Restore trash error:', error);
    res.status(500).json({ error: error.message || 'Failed to restore item' });
  }
});

/**
 * DELETE /api/trash/:id
 * Permanently delete an item from the bin.
 */
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const orgId = new Types.ObjectId(req.user!.orgId);
    const userId = new Types.ObjectId(req.user!._id);
    const id = req.params.id;

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid trash item ID' });
      return;
    }

    const trashItem = await TrashItem.findOneAndDelete({ _id: new Types.ObjectId(id), orgId }).lean();
    if (!trashItem) {
      res.status(404).json({ error: 'Item not found in bin' });
      return;
    }

    await createAuditLog({
      orgId,
      userId,
      action: 'permanent_delete',
      entityType: trashItem.entityType,
      entityId: new Types.ObjectId(trashItem.entityId),
      changes: { label: { from: trashItem.label, to: 'Permanently deleted' } },
    });

    res.json({ deleted: true });
  } catch (error) {
    console.error('Permanent delete error:', error);
    res.status(500).json({ error: 'Failed to permanently delete item' });
  }
});

export default router;
