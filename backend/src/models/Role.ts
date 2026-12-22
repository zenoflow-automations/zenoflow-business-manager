import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IRole extends Document {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  name: string;
  permissions: string[];
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// All available permission codes
export const PERMISSIONS = {
  // Dashboard
  DASHBOARD_VIEW: 'dashboard.view',

  // Transactions
  TRANSACTIONS_VIEW: 'transactions.view',
  TRANSACTIONS_CREATE: 'transactions.create',
  TRANSACTIONS_EDIT: 'transactions.edit',
  TRANSACTIONS_VOID: 'transactions.void',
  TRANSACTIONS_EXPORT: 'transactions.export',

  // Accounts
  ACCOUNTS_VIEW: 'accounts.view',
  ACCOUNTS_MANAGE: 'accounts.manage',
  ACCOUNTS_TRANSFER: 'accounts.transfer',

  // Clients
  CLIENTS_VIEW: 'clients.view',
  CLIENTS_MANAGE: 'clients.manage',

  // Projects
  PROJECTS_VIEW: 'projects.view',
  PROJECTS_MANAGE: 'projects.manage',
  PROJECTS_VIEW_FINANCIALS: 'projects.viewFinancials',

  // Invoices
  INVOICES_VIEW: 'invoices.view',
  INVOICES_MANAGE: 'invoices.manage',
  INVOICES_ALLOCATE_PAYMENTS: 'invoices.allocatePayments',

  // Categories
  CATEGORIES_VIEW: 'categories.view',
  CATEGORIES_MANAGE: 'categories.manage',

  // Reports
  REPORTS_VIEW: 'reports.view',
  REPORTS_EXPORT: 'reports.export',

  // Team
  TEAM_VIEW: 'team.view',
  TEAM_MANAGE: 'team.manage',

  // Settings
  SETTINGS_VIEW: 'settings.view',
  SETTINGS_MANAGE: 'settings.manage',

  // Audit
  AUDIT_VIEW: 'audit.view',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// Default role templates
export const FOUNDER_PERMISSIONS = Object.values(PERMISSIONS);

export const FINANCE_PERMISSIONS = [
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.TRANSACTIONS_VIEW,
  PERMISSIONS.TRANSACTIONS_CREATE,
  PERMISSIONS.TRANSACTIONS_EDIT,
  PERMISSIONS.TRANSACTIONS_VOID,
  PERMISSIONS.TRANSACTIONS_EXPORT,
  PERMISSIONS.ACCOUNTS_VIEW,
  PERMISSIONS.ACCOUNTS_MANAGE,
  PERMISSIONS.ACCOUNTS_TRANSFER,
  PERMISSIONS.CLIENTS_VIEW,
  PERMISSIONS.CLIENTS_MANAGE,
  PERMISSIONS.PROJECTS_VIEW,
  PERMISSIONS.PROJECTS_VIEW_FINANCIALS,
  PERMISSIONS.INVOICES_VIEW,
  PERMISSIONS.INVOICES_MANAGE,
  PERMISSIONS.INVOICES_ALLOCATE_PAYMENTS,
  PERMISSIONS.CATEGORIES_VIEW,
  PERMISSIONS.CATEGORIES_MANAGE,
  PERMISSIONS.REPORTS_VIEW,
  PERMISSIONS.REPORTS_EXPORT,
  PERMISSIONS.AUDIT_VIEW,
];

export const TEAM_MEMBER_PERMISSIONS = [
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.PROJECTS_VIEW,
  PERMISSIONS.CLIENTS_VIEW,
];

const roleSchema = new Schema<IRole>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Role name is required'],
      trim: true,
      maxlength: 100,
    },
    permissions: {
      type: [String],
      required: true,
      validate: {
        validator: function (perms: string[]) {
          const allPerms = Object.values(PERMISSIONS);
          return perms.every((p) => allPerms.includes(p as PermissionCode));
        },
        message: 'Invalid permission code',
      },
    },
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true }
);

roleSchema.index({ orgId: 1, name: 1 }, { unique: true });

export const Role = mongoose.model<IRole>('Role', roleSchema);
