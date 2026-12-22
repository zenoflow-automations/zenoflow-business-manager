import { Router, Response } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Transaction, Account } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody, validateObjectId } from '../middleware/validate';
import { PERMISSIONS } from '../models/Role';
import { createAuditLog, buildChanges } from '../utils/audit';

const router = Router();

// Schemas
const createTransactionSchema = z.object({
  txnDate: z.string().transform((s) => new Date(s)),
  type: z.enum(['income', 'expense']),
  amountPaise: z.number().int().positive('Amount must be positive'),
  categoryId: z.string().min(1, 'Category is required'),
  accountId: z.string().min(1, 'Account is required'),
  clientId: z.string().optional(),
  projectId: z.string().optional(),
  paymentMethod: z.string().max(100).optional(),
  referenceNumber: z.string().max(100).optional(),
  description: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
  idempotencyKey: z.string().optional(),
});

const transferSchema = z.object({
  txnDate: z.string().transform((s) => new Date(s)),
  amountPaise: z.number().int().positive('Amount must be positive'),
  sourceAccountId: z.string().min(1),
  destAccountId: z.string().min(1),
  description: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
  idempotencyKey: z.string().optional(),
});

const updateTransactionSchema = z.object({
  txnDate: z.string().transform((s) => new Date(s)).optional(),
  amountPaise: z.number().int().positive().optional(),
  categoryId: z.string().optional(),
  clientId: z.string().nullable().optional(),
  projectId: z.string().nullable().optional(),
  paymentMethod: z.string().max(100).optional(),
  referenceNumber: z.string().max(100).optional(),
  description: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
});

/**
 * GET /api/transactions
 * List transactions with filters, search, pagination.
 */
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.TRANSACTIONS_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const {
        page = '1',
        limit = '25',
        type,
        categoryId,
        accountId,
        clientId,
        projectId,
        startDate,
        endDate,
        search,
        sortBy = 'txnDate',
        sortOrder = 'desc',
      } = req.query as Record<string, string>;

      const filter: any = {
        orgId: req.orgId,
        isVoided: false,
      };

      if (type) filter.type = type;
      if (categoryId) filter.categoryId = categoryId;
      if (accountId) filter.accountId = accountId;
      if (clientId) filter.clientId = clientId;
      if (projectId) filter.projectId = projectId;

      if (startDate || endDate) {
        filter.txnDate = {};
        if (startDate) filter.txnDate.$gte = new Date(startDate as string);
        if (endDate) filter.txnDate.$lte = new Date(endDate as string);
      }

      if (search) {
        filter.$or = [
          { description: { $regex: search, $options: 'i' } },
          { referenceNumber: { $regex: search, $options: 'i' } },
          { notes: { $regex: search, $options: 'i' } },
        ];
      }

      const pageNum = Math.max(1, parseInt(page));
      const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
      const skip = (pageNum - 1) * limitNum;

      const sortField = ['txnDate', 'amountPaise', 'type', 'createdAt'].includes(sortBy) ? sortBy : 'txnDate';
      const sort: any = { [sortField]: sortOrder === 'asc' ? 1 : -1 };

      const [transactions, total] = await Promise.all([
        Transaction.find(filter)
          .populate('categoryId', 'name type')
          .populate('accountId', 'name type')
          .populate('destAccountId', 'name type')
          .populate('clientId', 'name')
          .populate('projectId', 'name')
          .populate('createdBy', 'name email')
          .sort(sort)
          .skip(skip)
          .limit(limitNum)
          .lean(),
        Transaction.countDocuments(filter),
      ]);

      res.json({
        transactions,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
      });
    } catch (error) {
      console.error('List transactions error:', error);
      res.status(500).json({ error: 'Failed to fetch transactions' });
    }
  }
);

/**
 * GET /api/transactions/:id
 */
router.get(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.TRANSACTIONS_VIEW),
  validateObjectId('id'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const transaction = await Transaction.findOne({
        _id: req.params.id,
        orgId: req.orgId,
      })
        .populate('categoryId', 'name type')
        .populate('accountId', 'name type')
        .populate('destAccountId', 'name type')
        .populate('clientId', 'name')
        .populate('projectId', 'name')
        .populate('createdBy', 'name email');

      if (!transaction) {
        res.status(404).json({ error: 'Transaction not found' });
        return;
      }

      res.json({ transaction });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch transaction' });
    }
  }
);

/**
 * POST /api/transactions
 * Create income or expense transaction.
 */
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.TRANSACTIONS_CREATE),
  validateBody(createTransactionSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const data = req.body;

      // Verify account belongs to org
      const account = await Account.findOne({ _id: data.accountId, orgId: req.orgId, isActive: true });
      if (!account) {
        res.status(400).json({ error: 'Invalid account' });
        return;
      }

      const transaction = await Transaction.create({
        orgId: req.orgId,
        txnDate: data.txnDate,
        type: data.type,
        amountPaise: data.amountPaise,
        categoryId: data.categoryId,
        accountId: data.accountId,
        clientId: data.clientId || undefined,
        projectId: data.projectId || undefined,
        paymentMethod: data.paymentMethod,
        referenceNumber: data.referenceNumber,
        description: data.description,
        notes: data.notes,
        idempotencyKey: data.idempotencyKey || undefined,
        createdBy: req.user!._id,
      });

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'transaction',
        entityId: transaction._id,
        action: 'create',
        changes: {
          type: { to: data.type },
          amountPaise: { to: data.amountPaise },
          accountId: { to: data.accountId },
        },
        ipAddress: req.ip,
      });

      const populated = await Transaction.findById(transaction._id)
        .populate('categoryId', 'name type')
        .populate('accountId', 'name type')
        .populate('clientId', 'name')
        .populate('projectId', 'name');

      res.status(201).json({ transaction: populated });
    } catch (error: any) {
      if (error.code === 11000 && error.keyPattern?.idempotencyKey) {
        // Return existing transaction for idempotent request
        const existing = await Transaction.findOne({
          orgId: req.orgId,
          idempotencyKey: req.body.idempotencyKey,
        });
        res.status(200).json({ transaction: existing, deduplicated: true });
        return;
      }
      console.error('Create transaction error:', error);
      res.status(500).json({ error: 'Failed to create transaction' });
    }
  }
);

/**
 * POST /api/transactions/transfer
 * Transfer between accounts (atomic).
 */
router.post(
  '/transfer',
  authenticate,
  requirePermission(PERMISSIONS.ACCOUNTS_TRANSFER),
  validateBody(transferSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    const session = await mongoose.startSession();
    try {
      session.startTransaction();

      const { txnDate, amountPaise, sourceAccountId, destAccountId, description, notes, idempotencyKey } = req.body;

      if (sourceAccountId === destAccountId) {
        res.status(400).json({ error: 'Source and destination accounts must be different' });
        return;
      }

      // Verify both accounts
      const [source, dest] = await Promise.all([
        Account.findOne({ _id: sourceAccountId, orgId: req.orgId, isActive: true }).session(session),
        Account.findOne({ _id: destAccountId, orgId: req.orgId, isActive: true }).session(session),
      ]);

      if (!source || !dest) {
        await session.abortTransaction();
        res.status(400).json({ error: 'Invalid source or destination account' });
        return;
      }

      const transaction = await Transaction.create(
        [{
          orgId: req.orgId,
          txnDate,
          type: 'transfer',
          amountPaise,
          accountId: sourceAccountId,
          destAccountId,
          description: description || `Transfer from ${source.name} to ${dest.name}`,
          notes,
          idempotencyKey: idempotencyKey || undefined,
          createdBy: req.user!._id,
        }],
        { session }
      );

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'transaction',
        entityId: transaction[0]._id,
        action: 'transfer',
        changes: {
          amountPaise: { to: amountPaise },
          sourceAccount: { to: source.name },
          destAccount: { to: dest.name },
        },
        ipAddress: req.ip,
      });

      await session.commitTransaction();

      res.status(201).json({ transaction: transaction[0] });
    } catch (error: any) {
      await session.abortTransaction();
      if (error.code === 11000 && error.keyPattern?.idempotencyKey) {
        const existing = await Transaction.findOne({
          orgId: req.orgId,
          idempotencyKey: req.body.idempotencyKey,
        });
        res.status(200).json({ transaction: existing, deduplicated: true });
        return;
      }
      console.error('Transfer error:', error);
      res.status(500).json({ error: 'Transfer failed' });
    } finally {
      session.endSession();
    }
  }
);

/**
 * PUT /api/transactions/:id
 * Edit a transaction (with audit trail).
 */
router.put(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.TRANSACTIONS_EDIT),
  validateObjectId('id'),
  validateBody(updateTransactionSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const existing = await Transaction.findOne({
        _id: req.params.id,
        orgId: req.orgId,
        isVoided: false,
      });

      if (!existing) {
        res.status(404).json({ error: 'Transaction not found' });
        return;
      }

      if (existing.type === 'transfer' || existing.type === 'reversal') {
        res.status(400).json({ error: 'Cannot edit transfer or reversal transactions. Void and re-create instead.' });
        return;
      }

      const oldData = existing.toObject();
      const updateFields = req.body;

      Object.assign(existing, updateFields);
      await existing.save();

      const changes = buildChanges(
        oldData as unknown as Record<string, unknown>,
        existing.toObject() as unknown as Record<string, unknown>,
        Object.keys(updateFields)
      );
      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'transaction',
        entityId: existing._id,
        action: 'update',
        changes,
        ipAddress: req.ip,
      });

      res.json({ transaction: existing });
    } catch (error) {
      console.error('Update transaction error:', error);
      res.status(500).json({ error: 'Failed to update transaction' });
    }
  }
);

/**
 * POST /api/transactions/:id/void
 * Void a transaction.
 */
router.post(
  '/:id/void',
  authenticate,
  requirePermission(PERMISSIONS.TRANSACTIONS_VOID),
  validateObjectId('id'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    const session = await mongoose.startSession();
    try {
      session.startTransaction();

      const existing = await Transaction.findOne({
        _id: req.params.id,
        orgId: req.orgId,
        isVoided: false,
      }).session(session);

      if (!existing) {
        await session.abortTransaction();
        res.status(404).json({ error: 'Transaction not found or already voided' });
        return;
      }

      // Create reversal transaction
      const reversal = await Transaction.create(
        [{
          orgId: req.orgId,
          txnDate: new Date(),
          type: 'reversal' as const,
          amountPaise: existing.amountPaise,
          categoryId: existing.categoryId,
          accountId: existing.accountId,
          destAccountId: existing.destAccountId,
          clientId: existing.clientId,
          projectId: existing.projectId,
          description: `Reversal of transaction ${existing._id}`,
          reversesTransactionId: existing._id,
          createdBy: req.user!._id,
        }],
        { session }
      );

      // Mark original as voided
      existing.isVoided = true;
      existing.voidedByTxnId = reversal[0]._id;
      await existing.save({ session });

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'transaction',
        entityId: existing._id,
        action: 'void',
        changes: {
          isVoided: { from: false, to: true },
          voidedByTxnId: { to: reversal[0]._id.toString() },
        },
        ipAddress: req.ip,
      });

      await session.commitTransaction();

      res.json({
        message: 'Transaction voided',
        voidedTransaction: existing,
        reversalTransaction: reversal[0],
      });
    } catch (error) {
      await session.abortTransaction();
      console.error('Void transaction error:', error);
      res.status(500).json({ error: 'Failed to void transaction' });
    } finally {
      session.endSession();
    }
  }
);

/**
 * GET /api/transactions/export/csv
 * Export filtered transactions as CSV.
 */
router.get(
  '/export/csv',
  authenticate,
  requirePermission(PERMISSIONS.TRANSACTIONS_EXPORT),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { type, categoryId, accountId, clientId, projectId, startDate, endDate } = req.query as Record<string, string>;

      const filter: any = { orgId: req.orgId, isVoided: false };
      if (type) filter.type = type;
      if (categoryId) filter.categoryId = categoryId;
      if (accountId) filter.accountId = accountId;
      if (clientId) filter.clientId = clientId;
      if (projectId) filter.projectId = projectId;
      if (startDate || endDate) {
        filter.txnDate = {};
        if (startDate) filter.txnDate.$gte = new Date(startDate);
        if (endDate) filter.txnDate.$lte = new Date(endDate);
      }

      const transactions = await Transaction.find(filter)
        .populate('categoryId', 'name')
        .populate('accountId', 'name')
        .populate('clientId', 'name')
        .populate('projectId', 'name')
        .sort({ txnDate: -1 })
        .lean();

      const headers = ['Date', 'Type', 'Amount (₹)', 'Category', 'Account', 'Client', 'Project', 'Description', 'Reference', 'Payment Method'];
      const rows = transactions.map((t: any) => [
        new Date(t.txnDate).toLocaleDateString('en-IN'),
        t.type,
        (t.amountPaise / 100).toFixed(2),
        t.categoryId?.name || '',
        t.accountId?.name || '',
        t.clientId?.name || '',
        t.projectId?.name || '',
        t.description || '',
        t.referenceNumber || '',
        t.paymentMethod || '',
      ]);

      const csv = [headers.join(','), ...rows.map((r: string[]) => r.map((c) => `"${(c || '').replace(/"/g, '""')}"`).join(','))].join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=transactions.csv');
      res.send(csv);
    } catch (error) {
      console.error('Export CSV error:', error);
      res.status(500).json({ error: 'Failed to export transactions' });
    }
  }
);

export default router;
