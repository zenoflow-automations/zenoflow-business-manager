import {
  DEMO_ACCOUNTS,
  DEMO_AUDIT_LOGS,
  DEMO_CATEGORIES,
  DEMO_CLIENTS,
  DEMO_DASHBOARD,
  DEMO_INVOICES,
  DEMO_PNL,
  DEMO_PROJECTS,
  DEMO_TRANSACTIONS,
} from './demoData';

const API_BASE = '/api';

async function withDemoFallback<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

interface RequestOptions extends RequestInit {
  token?: string;
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

let storedToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  storedToken = token;
  if (typeof window !== 'undefined') {
    if (token) {
      localStorage.setItem('zenoflow_token', token);
    } else {
      localStorage.removeItem('zenoflow_token');
    }
  }
};

export const getAuthToken = (): string | null => {
  if (storedToken) return storedToken;
  if (typeof window !== 'undefined') {
    return localStorage.getItem('zenoflow_token');
  }
  return null;
};

export async function apiRequest<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const token = options.token || getAuthToken();
  const headers = new Headers(options.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
    setAuthToken(null);
    window.location.href = '/login';
    throw new ApiError('Session expired. Please log in again.', 401);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(data.error || 'An unexpected error occurred', response.status, data);
  }

  return data as T;
}

export const api = {
  // Auth
  login: (credentials: { email: string; password: string }) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  me: () => apiRequest('/auth/me'),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),

  // Dashboard & Analytics
  getDashboard: (params?: { startDate?: string; endDate?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return withDemoFallback(apiRequest(`/reports/dashboard${q ? `?${q}` : ''}`), DEMO_DASHBOARD);
  },
  getPnL: (params?: { startDate?: string; endDate?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return withDemoFallback(apiRequest(`/reports/pnl${q ? `?${q}` : ''}`), DEMO_PNL);
  },
  getProjectProfitability: () =>
    withDemoFallback(apiRequest('/reports/project-profitability'), { projects: DEMO_PROJECTS }),

  // Accounts
  getAccounts: () => withDemoFallback(apiRequest('/accounts'), { accounts: DEMO_ACCOUNTS }),
  createAccount: (data: any) => apiRequest('/accounts', { method: 'POST', body: JSON.stringify(data) }),
  updateAccount: (id: string, data: any) => apiRequest(`/accounts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Transactions
  getTransactions: (filters?: Record<string, string>) => {
    const q = new URLSearchParams(filters).toString();
    return withDemoFallback(
      apiRequest(`/transactions${q ? `?${q}` : ''}`),
      { transactions: DEMO_TRANSACTIONS, total: DEMO_TRANSACTIONS.length, page: 1, limit: 20 }
    );
  },
  createTransaction: (data: any) => apiRequest('/transactions', { method: 'POST', body: JSON.stringify(data) }),
  transferFunds: (data: any) => apiRequest('/transactions/transfer', { method: 'POST', body: JSON.stringify(data) }),
  voidTransaction: (id: string, reason: string) =>
    apiRequest(`/transactions/${id}/void`, { method: 'POST', body: JSON.stringify({ reason }) }),

  // Invoices
  getInvoices: (filters?: Record<string, string>) => {
    const q = new URLSearchParams(filters).toString();
    return withDemoFallback(apiRequest(`/invoices${q ? `?${q}` : ''}`), { invoices: DEMO_INVOICES });
  },
  createInvoice: (data: any) => apiRequest('/invoices', { method: 'POST', body: JSON.stringify(data) }),
  allocatePayment: (invoiceId: string, data: any) =>
    apiRequest(`/invoices/${invoiceId}/allocate`, { method: 'POST', body: JSON.stringify(data) }),

  // Categories
  getCategories: () => withDemoFallback(apiRequest('/categories'), { categories: DEMO_CATEGORIES }),
  createCategory: (data: any) => apiRequest('/categories', { method: 'POST', body: JSON.stringify(data) }),

  // Clients
  getClients: () => withDemoFallback(apiRequest('/clients'), { clients: DEMO_CLIENTS }),
  createClient: (data: any) => apiRequest('/clients', { method: 'POST', body: JSON.stringify(data) }),
  updateClient: (id: string, data: any) => apiRequest(`/clients/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Projects
  getProjects: () => withDemoFallback(apiRequest('/projects'), { projects: DEMO_PROJECTS }),
  createProject: (data: any) => apiRequest('/projects', { method: 'POST', body: JSON.stringify(data) }),
  updateProject: (id: string, data: any) => apiRequest(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Audit Logs / Activities
  getAuditLogs: (filters?: Record<string, string>) => {
    const q = new URLSearchParams(filters).toString();
    return withDemoFallback(apiRequest(`/audit-logs${q ? `?${q}` : ''}`), { logs: DEMO_AUDIT_LOGS });
  },

  // Deleted Bin (7-day soft delete)
  getTrash: () => apiRequest('/trash'),
  moveToTrash: (entityType: 'account' | 'client' | 'project' | 'invoice' | 'transaction', entityId: string, label?: string) =>
    apiRequest('/trash/move', { method: 'POST', body: JSON.stringify({ entityType, entityId, label }) }),
  restoreTrash: (id: string) => apiRequest(`/trash/${id}/restore`, { method: 'POST' }),
  permanentDeleteTrash: (id: string) => apiRequest(`/trash/${id}`, { method: 'DELETE' }),

  // Users & Roles
  getUsers: () => apiRequest('/users'),
  getRoles: () => apiRequest('/users/roles'),
};
