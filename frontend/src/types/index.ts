export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  roleId: {
    _id: string;
    name: string;
    permissions: string[];
  };
  isActive: boolean;
  createdAt: string;
}

export interface Account {
  _id: string;
  name: string;
  type: 'cash' | 'bank' | 'upi' | 'payment_gateway';
  openingBalancePaise: number;
  openingBalanceDate: string;
  currentBalancePaise: number;
  description?: string;
  isActive: boolean;
}

export interface Category {
  _id: string;
  name: string;
  type: 'income' | 'expense';
  isActive: boolean;
  isDefault: boolean;
}

export interface Client {
  _id: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  notes?: string;
  isActive: boolean;
}

export interface Project {
  _id: string;
  clientId: Client | string;
  name: string;
  type: 'fixed' | 'retainer' | 'hourly';
  agreedPricePaise: number;
  startDate?: string;
  expectedCompletion?: string;
  status: 'active' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled';
}

export interface Transaction {
  _id: string;
  txnDate: string;
  type: 'income' | 'expense' | 'transfer' | 'reversal';
  amountPaise: number;
  categoryId?: Category;
  accountId: Account;
  destAccountId?: Account;
  clientId?: Client;
  projectId?: Project;
  paymentMethod?: string;
  referenceNumber?: string;
  description?: string;
  notes?: string;
  isVoided: boolean;
  voidReason?: string;
  createdAt: string;
}

export interface Invoice {
  _id: string;
  invoiceNumber: string;
  clientId: Client;
  projectId?: Project;
  invoiceDate: string;
  dueDate: string;
  subtotalPaise: number;
  taxRatePct: number;
  taxAmountPaise: number;
  totalPaise: number;
  paidAmountPaise: number;
  status: 'draft' | 'sent' | 'paid' | 'partially_paid' | 'overdue' | 'cancelled';
  notes?: string;
  createdAt: string;
}

export interface AuditLog {
  _id: string;
  userId: {
    _id: string;
    name: string;
    email: string;
  };
  entityType: string;
  entityId: string;
  action: string;
  changes: Record<string, { from?: unknown; to?: unknown }>;
  createdAt: string;
}

export interface DashboardSummary {
  summary: {
    totalIncomePaise: number;
    totalExpensePaise: number;
    netProfitPaise: number;
    profitMarginPct: number;
    totalLiquidBalancePaise: number;
    totalOutstandingReceivablesPaise: number;
  };
  monthlyHistory: {
    month: string;
    incomePaise: number;
    expensePaise: number;
    netProfitPaise: number;
  }[];
  expenseByCategory: {
    categoryId: string;
    categoryName: string;
    totalPaise: number;
    count: number;
  }[];
}
