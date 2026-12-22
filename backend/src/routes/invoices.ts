import { Router, Response } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Invoice, PaymentAllocation, Transaction } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody, validateObjectId } from '../middleware/validate';
import { PERMISSIONS } from '../models/Role';
import { createAuditLog } from '../utils/audit';

const router = Router();

const createInvoiceSchema = z.object({
  invoiceNumber: z.string().min(1).max(50),
  clientId: z.string().min(1),
  projectId: z.string().optional(),
  invoiceDate: z.string().transform((s) => new Date(s)),
  dueDate: z.string().transform((s) => new Date(s)),
  totalPaise: z.number().int().positive(),
  notes: z.string().max(2000).optional(),
});

const updateInvoiceSchema = z.object({
  invoiceDate: z.string().transform((s) => new Date(s)).optional(),
  dueDate: z.string().transform((s) => new Date(s)).optional(),
  totalPaise: z.number().int().positive().optional(),
  status: z.enum(['draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled']).optional(),
  notes: z.string().max(2000).optional(),
});

const allocatePaymentSchema = z.object({
  transactionId: z.string().min(1),
  amountPaise: z.number().int().positive(),
});

/**
 * GET /api/invoices
 */
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.INVOICES_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { clientId, projectId, status, startDate, endDate } = req.query;
      const filter: any = { orgId: req.orgId };

      if (clientId) filter.clientId = clientId;
      if (projectId) filter.projectId = projectId;
      if (status) filter.status = status;
      if (startDate || endDate) {
        filter.dueDate = {};
        if (startDate) filter.dueDate.$gte = new Date(startDate as string);
        if (endDate) filter.dueDate.$lte = new Date(endDate as string);
      }

      const invoices = await Invoice.find(filter)
        .populate('clientId', 'name')
        .populate('projectId', 'name')
        .sort({ invoiceDate: -1 })
        .lean();

      // Get allocations for each invoice
      const invoiceIds = invoices.map((i) => i._id);
      const allocations = await PaymentAllocation.aggregate([
        { $match: { invoiceId: { $in: invoiceIds }, orgId: req.orgId } },
        { $group: { _id: '$invoiceId', totalAllocatedPaise: { $sum: '$amountPaise' } } },
      ]);

      const allocationMap = new Map(allocations.map((a: any) => [a._id.toString(), a.totalAllocatedPaise]));

      const enrichedInvoices = invoices.map((inv) => ({
        ...inv,
        paidPaise: allocationMap.get(inv._id.toString()) || 0,
        remainingPaise: inv.totalPaise - (allocationMap.get(inv._id.toString()) || 0),
      }));

      res.json({ invoices: enrichedInvoices });
    } catch (error) {
      console.error('List invoices error:', error);
      res.status(500).json({ error: 'Failed to fetch invoices' });
    }
  }
);

/**
 * GET /api/invoices/:id
 */
router.get(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.INVOICES_VIEW),
  validateObjectId('id'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const invoice = await Invoice.findOne({ _id: req.params.id, orgId: req.orgId })
        .populate('clientId', 'name email phone')
        .populate('projectId', 'name');

      if (!invoice) {
        res.status(404).json({ error: 'Invoice not found' });
        return;
      }

      const allocations = await PaymentAllocation.find({
        invoiceId: invoice._id,
        orgId: req.orgId,
      }).populate('transactionId', 'txnDate amountPaise description referenceNumber');

      const totalAllocated = allocations.reduce((sum, a) => sum + a.amountPaise, 0);

      res.json({
        invoice,
        allocations,
        paidPaise: totalAllocated,
        remainingPaise: invoice.totalPaise - totalAllocated,
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch invoice' });
    }
  }
);

/**
 * POST /api/invoices
 */
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.INVOICES_MANAGE),
  validateBody(createInvoiceSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const invoice = await Invoice.create({
        orgId: req.orgId,
        ...req.body,
        createdBy: req.user!._id,
      });

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'invoice',
        entityId: invoice._id,
        action: 'create',
        changes: { invoiceNumber: { to: invoice.invoiceNumber }, totalPaise: { to: invoice.totalPaise } },
      });

      const populated = await Invoice.findById(invoice._id)
        .populate('clientId', 'name')
        .populate('projectId', 'name');
      res.status(201).json({ invoice: populated });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Invoice number already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to create invoice' });
    }
  }
);

/**
 * PUT /api/invoices/:id
 */
router.put(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.INVOICES_MANAGE),
  validateObjectId('id'),
  validateBody(updateInvoiceSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const invoice = await Invoice.findOneAndUpdate(
        { _id: req.params.id, orgId: req.orgId },
        req.body,
        { new: true, runValidators: true }
      );
      if (!invoice) {
        res.status(404).json({ error: 'Invoice not found' });
        return;
      }
      res.json({ invoice });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update invoice' });
    }
  }
);

/**
 * POST /api/invoices/:id/allocate
 * Allocate a payment transaction to an invoice.
 */
router.post(
  '/:id/allocate',
  authenticate,
  requirePermission(PERMISSIONS.INVOICES_ALLOCATE_PAYMENTS),
  validateObjectId('id'),
  validateBody(allocatePaymentSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    const session = await mongoose.startSession();
    try {
      session.startTransaction();

      const { transactionId, amountPaise } = req.body;

      // Verify invoice exists and belongs to org
      const invoice = await Invoice.findOne({
        _id: req.params.id,
        orgId: req.orgId,
      }).session(session);

      if (!invoice) {
        await session.abortTransaction();
        res.status(404).json({ error: 'Invoice not found' });
        return;
      }

      // Verify transaction is an income transaction
      const transaction = await Transaction.findOne({
        _id: transactionId,
        orgId: req.orgId,
        type: 'income',
        isVoided: false,
      }).session(session);

      if (!transaction) {
        await session.abortTransaction();
        res.status(400).json({ error: 'Invalid income transaction' });
        return;
      }

      // Check available unallocated amount on this transaction
      const existingAllocations = await PaymentAllocation.aggregate([
        { $match: { transactionId: transaction._id, orgId: req.orgId } },
        { $group: { _id: null, total: { $sum: '$amountPaise' } } },
      ]);
      const alreadyAllocated = existingAllocations[0]?.total || 0;
      const availableOnTransaction = transaction.amountPaise - alreadyAllocated;

      if (amountPaise > availableOnTransaction) {
        await session.abortTransaction();
        res.status(400).json({
          error: 'Allocation exceeds available unallocated amount on this transaction',
          availablePaise: availableOnTransaction,
        });
        return;
      }

      // Check remaining on invoice
      const invoiceAllocations = await PaymentAllocation.aggregate([
        { $match: { invoiceId: invoice._id, orgId: req.orgId } },
        { $group: { _id: null, total: { $sum: '$amountPaise' } } },
      ]);
      const invoicePaid = invoiceAllocations[0]?.total || 0;
      const invoiceRemaining = invoice.totalPaise - invoicePaid;

      if (amountPaise > invoiceRemaining) {
        await session.abortTransaction();
        res.status(400).json({
          error: 'Allocation would overpay the invoice',
          remainingPaise: invoiceRemaining,
        });
        return;
      }

      // Create allocation
      const allocation = await PaymentAllocation.create(
        [{
          orgId: req.orgId,
          invoiceId: invoice._id,
          transactionId: transaction._id,
          amountPaise,
          createdBy: req.user!._id,
        }],
        { session }
      );

      // Update invoice status
      const newPaid = invoicePaid + amountPaise;
      if (newPaid >= invoice.totalPaise) {
        invoice.status = 'paid';
      } else if (newPaid > 0) {
        invoice.status = 'partially_paid';
      }
      await invoice.save({ session });

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'payment_allocation',
        entityId: allocation[0]._id,
        action: 'allocate',
        changes: {
          invoiceId: { to: invoice._id.toString() },
          transactionId: { to: transaction._id.toString() },
          amountPaise: { to: amountPaise },
        },
      });

      await session.commitTransaction();
      res.status(201).json({ allocation: allocation[0] });
    } catch (error) {
      await session.abortTransaction();
      console.error('Allocate payment error:', error);
      res.status(500).json({ error: 'Failed to allocate payment' });
    } finally {
      session.endSession();
    }
  }
);

export default router;
