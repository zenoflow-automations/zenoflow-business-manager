import { Router, Response } from 'express';
import { z } from 'zod';
import { Account, Transaction } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody, validateObjectId } from '../middleware/validate';
import { PERMISSIONS } from '../models/Role';
import { createAuditLog } from '../utils/audit';

const router = Router();

const createAccountSchema = z.object({
  name: z.string().min(1).max(200),
  type: z.enum(['cash', 'bank', 'upi', 'payment_gateway']),
  openingBalancePaise: z.number().int().default(0),
  openingBalanceDate: z.string().transform((s) => new Date(s)),
  description: z.string().max(500).optional(),
});

const updateAccountSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(500).optional(),
  isActive: z.boolean().optional(),
});

/**
 * Compute current balance for an account.
 * balance = opening + SUM(income to account) - SUM(expense from account) + SUM(transfer in) - SUM(transfer out)
 */
async function computeAccountBalance(accountId: string, orgId: any): Promise<number> {
  const account = await Account.findOne({ _id: accountId, orgId });
  if (!account) return 0;

  const result = await Transaction.aggregate([
    {
      $match: {
        orgId: account.orgId,
        isVoided: false,
        $or: [
          { accountId: account._id },
          { destAccountId: account._id },
        ],
      },
    },
    {
      $group: {
        _id: null,
        incomeIn: {
          $sum: {
            $cond: [{ $and: [{ $eq: ['$accountId', account._id] }, { $eq: ['$type', 'income'] }] }, '$amountPaise', 0],
          },
        },
        expenseOut: {
          $sum: {
            $cond: [{ $and: [{ $eq: ['$accountId', account._id] }, { $eq: ['$type', 'expense'] }] }, '$amountPaise', 0],
          },
        },
        transferOut: {
          $sum: {
            $cond: [{ $and: [{ $eq: ['$accountId', account._id] }, { $eq: ['$type', 'transfer'] }] }, '$amountPaise', 0],
          },
        },
        transferIn: {
          $sum: {
            $cond: [{ $and: [{ $eq: ['$destAccountId', account._id] }, { $eq: ['$type', 'transfer'] }] }, '$amountPaise', 0],
          },
        },
        reversalAdjust: {
          $sum: {
            $cond: [{ $eq: ['$type', 'reversal'] }, 0, 0], // Reversals are already excluded via isVoided
          },
        },
      },
    },
  ]);

  const totals = result[0] || { incomeIn: 0, expenseOut: 0, transferOut: 0, transferIn: 0 };
  return account.openingBalancePaise + totals.incomeIn - totals.expenseOut + totals.transferIn - totals.transferOut;
}

/**
 * GET /api/accounts
 */
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.ACCOUNTS_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const accounts = await Account.find({ orgId: req.orgId }).sort({ name: 1 }).lean();

      // Compute balances for all accounts
      const accountsWithBalance = await Promise.all(
        accounts.map(async (acc) => ({
          ...acc,
          currentBalancePaise: await computeAccountBalance(acc._id.toString(), req.orgId),
        }))
      );

      res.json({ accounts: accountsWithBalance });
    } catch (error) {
      console.error('List accounts error:', error);
      res.status(500).json({ error: 'Failed to fetch accounts' });
    }
  }
);

/**
 * GET /api/accounts/:id
 */
router.get(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.ACCOUNTS_VIEW),
  validateObjectId('id'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const account = await Account.findOne({ _id: req.params.id, orgId: req.orgId }).lean();
      if (!account) {
        res.status(404).json({ error: 'Account not found' });
        return;
      }

      const currentBalancePaise = await computeAccountBalance(account._id.toString(), req.orgId);
      res.json({ account: { ...account, currentBalancePaise } });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch account' });
    }
  }
);

/**
 * POST /api/accounts
 */
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.ACCOUNTS_MANAGE),
  validateBody(createAccountSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const account = await Account.create({
        orgId: req.orgId,
        ...req.body,
      });

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'account',
        entityId: account._id,
        action: 'create',
        changes: { name: { to: account.name }, type: { to: account.type } },
      });

      res.status(201).json({ account });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Account name already exists' });
        return;
      }
      console.error('Create account error:', error);
      res.status(500).json({ error: 'Failed to create account' });
    }
  }
);

/**
 * PUT /api/accounts/:id
 */
router.put(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.ACCOUNTS_MANAGE),
  validateObjectId('id'),
  validateBody(updateAccountSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const account = await Account.findOne({ _id: req.params.id, orgId: req.orgId });
      if (!account) {
        res.status(404).json({ error: 'Account not found' });
        return;
      }

      const oldData = account.toObject();
      Object.assign(account, req.body);
      await account.save();

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'account',
        entityId: account._id,
        action: 'update',
        changes: { name: { from: oldData.name, to: account.name } },
      });

      res.json({ account });
    } catch (error: any) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'Account name already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to update account' });
    }
  }
);

export { computeAccountBalance };
export default router;
