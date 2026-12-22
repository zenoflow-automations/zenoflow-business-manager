import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { Transaction, Account, Invoice, Project, Category } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { PERMISSIONS } from '../models/Role';

const router = Router();

/**
 * GET /api/reports/dashboard
 * Aggregated KPIs for executive dashboard:
 * - Total Income (filtered or all time / MTD / YTD)
 * - Total Expenses
 * - Net Profit & Profit Margin
 * - Total Cash & Bank Balances
 * - Total Outstanding Receivables (Invoices unpaid / partially paid)
 * - Recent 6-12 month trends (Income vs Expense)
 */
router.get(
  '/dashboard',
  authenticate,
  requirePermission(PERMISSIONS.REPORTS_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const orgId = req.orgId;
      const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

      const dateFilter: any = {};
      if (startDate) dateFilter.$gte = new Date(startDate);
      if (endDate) dateFilter.$lte = new Date(endDate);

      const txnDateMatch = Object.keys(dateFilter).length > 0 ? { txnDate: dateFilter } : {};

      // 1. Calculate Income & Expense in period
      const txnTotals = await Transaction.aggregate([
        {
          $match: {
            orgId,
            isVoided: false,
            type: { $in: ['income', 'expense'] },
            ...txnDateMatch,
          },
        },
        {
          $group: {
            _id: '$type',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]);

      let totalIncomePaise = 0;
      let totalExpensePaise = 0;
      for (const item of txnTotals) {
        if (item._id === 'income') totalIncomePaise = item.totalPaise;
        if (item._id === 'expense') totalExpensePaise = item.totalPaise;
      }

      const netProfitPaise = totalIncomePaise - totalExpensePaise;
      const profitMarginPct = totalIncomePaise > 0 
        ? Math.round(((netProfitPaise / totalIncomePaise) * 100) * 100) / 100 
        : 0;

      // 2. Compute Total Liquid Balances across all active accounts
      const accounts = await Account.find({ orgId, isActive: true }).lean();
      
      const accountTxnTotals = await Transaction.aggregate([
        {
          $match: {
            orgId,
            isVoided: false,
          },
        },
        {
          $group: {
            _id: null,
            incomeTotal: {
              $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amountPaise', 0] },
            },
            expenseTotal: {
              $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amountPaise', 0] },
            },
          },
        },
      ]);

      const initialOpeningPaise = accounts.reduce((acc, a) => acc + (a.openingBalancePaise || 0), 0);
      const incTotal = accountTxnTotals[0]?.incomeTotal || 0;
      const expTotal = accountTxnTotals[0]?.expenseTotal || 0;
      const totalLiquidBalancePaise = initialOpeningPaise + incTotal - expTotal;

      // 3. Compute Outstanding Receivables from unpaid / partially paid invoices
      const invoiceTotals = await Invoice.aggregate([
        {
          $match: {
            orgId,
            status: { $in: ['sent', 'partially_paid', 'overdue', 'draft'] },
          },
        },
        {
          $group: {
            _id: null,
            totalBilledPaise: { $sum: '$totalPaise' },
            totalPaidPaise: { $sum: '$paidAmountPaise' },
          },
        },
      ]);

      const totalBilled = invoiceTotals[0]?.totalBilledPaise || 0;
      const totalPaid = invoiceTotals[0]?.totalPaidPaise || 0;
      const totalOutstandingReceivablesPaise = Math.max(0, totalBilled - totalPaid);

      // 4. Monthly Trend (last 6 months, or anchored to latest transaction month if recent months are empty)
      let sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
      sixMonthsAgo.setDate(1);
      sixMonthsAgo.setHours(0, 0, 0, 0);

      let monthlyTrends = await Transaction.aggregate([
        {
          $match: {
            orgId,
            isVoided: false,
            type: { $in: ['income', 'expense'] },
            txnDate: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: '$txnDate' },
              month: { $month: '$txnDate' },
              type: '$type',
            },
            totalPaise: { $sum: '$amountPaise' },
          },
        },
        {
          $sort: { '_id.year': 1, '_id.month': 1 },
        },
      ]);

      if (monthlyTrends.length === 0) {
        const latestTxn = await Transaction.findOne({
          orgId,
          isVoided: false,
          type: { $in: ['income', 'expense'] },
        })
          .sort({ txnDate: -1 })
          .select('txnDate')
          .lean();

        if (latestTxn?.txnDate) {
          sixMonthsAgo = new Date(latestTxn.txnDate);
          sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
          sixMonthsAgo.setDate(1);
          sixMonthsAgo.setHours(0, 0, 0, 0);

          monthlyTrends = await Transaction.aggregate([
            {
              $match: {
                orgId,
                isVoided: false,
                type: { $in: ['income', 'expense'] },
                txnDate: { $gte: sixMonthsAgo },
              },
            },
            {
              $group: {
                _id: {
                  year: { $year: '$txnDate' },
                  month: { $month: '$txnDate' },
                  type: '$type',
                },
                totalPaise: { $sum: '$amountPaise' },
              },
            },
            {
              $sort: { '_id.year': 1, '_id.month': 1 },
            },
          ]);
        }
      }

      // Normalize monthly data
      const monthMap = new Map<string, { month: string; incomePaise: number; expensePaise: number; netProfitPaise: number }>();
      for (let i = 0; i < 6; i++) {
        const d = new Date(sixMonthsAgo);
        d.setMonth(d.getMonth() + i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const monthLabel = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        monthMap.set(key, { month: monthLabel, incomePaise: 0, expensePaise: 0, netProfitPaise: 0 });
      }

      for (const row of monthlyTrends) {
        const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
        const entry = monthMap.get(key);
        if (entry) {
          if (row._id.type === 'income') entry.incomePaise += row.totalPaise;
          if (row._id.type === 'expense') entry.expensePaise += row.totalPaise;
          entry.netProfitPaise = entry.incomePaise - entry.expensePaise;
        }
      }

      const monthlyHistory = Array.from(monthMap.values());

      // 5. Category Breakdown (Top Expenses)
      const expenseByCategory = await Transaction.aggregate([
        {
          $match: {
            orgId,
            isVoided: false,
            type: 'expense',
            ...txnDateMatch,
          },
        },
        {
          $group: {
            _id: '$categoryId',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            categoryId: '$_id',
            categoryName: { $ifNull: ['$category.name', 'Uncategorized'] },
            color: '$category.color',
            totalPaise: 1,
            count: 1,
          },
        },
        { $sort: { totalPaise: -1 } },
        { $limit: 10 },
      ]);

      res.json({
        summary: {
          totalIncomePaise,
          totalExpensePaise,
          netProfitPaise,
          profitMarginPct,
          totalLiquidBalancePaise,
          totalOutstandingReceivablesPaise,
        },
        monthlyHistory,
        expenseByCategory,
      });
    } catch (error) {
      console.error('Dashboard report error:', error);
      res.status(500).json({ error: 'Failed to generate dashboard reports' });
    }
  }
);

/**
 * GET /api/reports/pnl
 * Detailed Profit & Loss statement with customizable date range and breakdown
 */
router.get(
  '/pnl',
  authenticate,
  requirePermission(PERMISSIONS.REPORTS_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const orgId = req.orgId;
      const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

      const match: any = { orgId, isVoided: false };
      if (startDate || endDate) {
        match.txnDate = {};
        if (startDate) match.txnDate.$gte = new Date(startDate);
        if (endDate) match.txnDate.$lte = new Date(endDate);
      }

      // Income breakdown by category
      const incomeCategories = await Transaction.aggregate([
        { $match: { ...match, type: 'income' } },
        {
          $group: {
            _id: '$categoryId',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            categoryId: '$_id',
            categoryName: { $ifNull: ['$category.name', 'Other Income'] },
            totalPaise: 1,
            count: 1,
          },
        },
        { $sort: { totalPaise: -1 } },
      ]);

      // Expense breakdown by category
      const expenseCategories = await Transaction.aggregate([
        { $match: { ...match, type: 'expense' } },
        {
          $group: {
            _id: '$categoryId',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            categoryId: '$_id',
            categoryName: { $ifNull: ['$category.name', 'Other Expenses'] },
            totalPaise: 1,
            count: 1,
          },
        },
        { $sort: { totalPaise: -1 } },
      ]);

      const totalRevenuePaise = incomeCategories.reduce((acc, c) => acc + c.totalPaise, 0);
      const totalOperatingExpensesPaise = expenseCategories.reduce((acc, c) => acc + c.totalPaise, 0);
      const netProfitPaise = totalRevenuePaise - totalOperatingExpensesPaise;

      res.json({
        totalRevenuePaise,
        totalOperatingExpensesPaise,
        netProfitPaise,
        incomeCategories,
        expenseCategories,
      });
    } catch (error) {
      console.error('PnL report error:', error);
      res.status(500).json({ error: 'Failed to generate P&L report' });
    }
  }
);

/**
 * GET /api/reports/project-profitability
 * Margins and profitability per client project
 */
router.get(
  '/project-profitability',
  authenticate,
  requirePermission(PERMISSIONS.REPORTS_VIEW),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const orgId = req.orgId;

      const projects = await Project.find({ orgId })
        .populate('clientId', 'name contactPerson')
        .lean();

      // Aggregate revenue & expenses per project
      const projectFinancials = await Transaction.aggregate([
        {
          $match: {
            orgId,
            isVoided: false,
            projectId: { $ne: null },
            type: { $in: ['income', 'expense'] },
          },
        },
        {
          $group: {
            _id: '$projectId',
            totalIncomePaise: {
              $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amountPaise', 0] },
            },
            totalExpensePaise: {
              $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amountPaise', 0] },
            },
          },
        },
      ]);

      const financialsMap = new Map<string, { income: number; expense: number }>();
      for (const f of projectFinancials) {
        if (f._id) {
          financialsMap.set(f._id.toString(), {
            income: f.totalIncomePaise,
            expense: f.totalExpensePaise,
          });
        }
      }

      const report = projects.map((p) => {
        const pId = p._id.toString();
        const financial = financialsMap.get(pId) || { income: 0, expense: 0 };
        const profitPaise = financial.income - financial.expense;
        const marginPct = financial.income > 0 
          ? Math.round(((profitPaise / financial.income) * 100) * 100) / 100 
          : 0;

        return {
          _id: p._id,
          name: p.name,
          client: p.clientId,
          status: p.status,
          agreedPricePaise: p.agreedPricePaise,
          revenueRealizedPaise: financial.income,
          expensesIncurredPaise: financial.expense,
          netProfitPaise: profitPaise,
          profitMarginPct: marginPct,
        };
      });

      res.json({ projects: report });
    } catch (error) {
      console.error('Project profitability error:', error);
      res.status(500).json({ error: 'Failed to generate project profitability report' });
    }
  }
);

export default router;
