# Zenoflow Business Manager

Internal financial management web application custom-built for **Zenoflow Automations**. Tracks business income, operating expenses, liquid cash and bank balances, client receivables, project costs, and real-time profitability.

---

## Architecture Overview

```
The ZenoFlow/
├── backend/                  # Node.js + Express + TypeScript + Mongoose REST API
│   ├── src/
│   │   ├── middleware/       # JWT Auth, RBAC, Zod validation, Rate limiter
│   │   ├── models/           # Mongoose schemas (Accounts, Invoices, Transactions, etc.)
│   │   ├── routes/           # REST endpoints (/auth, /accounts, /transactions, /reports, etc.)
│   │   ├── utils/            # Money (paise arithmetic), Audit log utilities
│   │   ├── index.ts          # Express server bootstrapping
│   │   └── seed.ts           # Complete database seed script
│   └── tests/                # Jest & Supertest integration tests
│
└── frontend/                 # Next.js 14 App Router + TypeScript + Tailwind CSS
    └── src/
        ├── app/              # App router pages (Dashboard, Ledger, Invoices, Accounts, etc.)
        ├── components/       # Layouts, Sidebar, Header, Modals (Transaction, Transfer)
        ├── lib/              # API client, Indian Rupee formatting helpers (₹)
        └── types/            # TypeScript interfaces
```

---

## Financial Precision & Core Guarantees

1. **Paise Integer Arithmetic:** All monetary amounts are stored as integers in paise (`₹1.00 = 100 paise`), preventing floating-point inaccuracies.
2. **Immutable Reversals:** Financial records are never hard-deleted. Corrections are performed via audit-backed reversal transactions (`type: 'reversal'` / `isVoided: true`).
3. **Dynamic Balance Derivation:** Balances are never cached or statically written; they are computed dynamically from opening balance + ledger inflows - ledger outflows.
4. **Idempotency Protection:** Prevents duplicate charges or transfers using unique compound indexes (`{ orgId, idempotencyKey }`).
5. **Multi-tenant Organization Scoping:** Every document belongs to an `orgId`.

---

## Quick Start

### 1. Backend Setup & Seed

```bash
cd backend
npm install
npm run seed     # Populates accounts, categories, projects, clients, and transactions
npm run dev      # Starts Express server at http://localhost:5001
```

#### Default Credentials:
- **Founder / Admin:** `admin@zenoflow.com` / `Password123!`
- **Finance Manager:** `finance@zenoflow.com` / `Password123!`

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev      # Starts Next.js app at http://localhost:3001
```

---

## Modules & Features

- **Executive Financial Command Center:** Live liquid capital card, revenue inflows, operating outflows, net profit margin %, 6-month comparative income vs expense chart, and expense category breakdown.
- **General Ledger:** Paginated ledger with filters by category, account, type (income, expense, transfer), search, CSV export, and double-entry reversal voiding modal.
- **Accounts & Capital Reserves:** HDFC, ICICI, Razorpay Gateway, and Cash accounts with real-time reconciled balances.
- **Inter-Account Transfers:** Move capital seamlessly between accounts (e.g. Gateway settlement to Bank, Bank to Petty Cash).
- **Invoicing & Receivables:** Client billings, 18% GST calculation, status tracking (draft, sent, partially paid, paid, overdue), and one-click payment allocation.
- **Project Costing & Margins:** Project profitability tracker comparing agreed price vs realized revenue vs developer/cloud costs.
- **P&L Statement:** Formal accounting statement with date-range filters and print/PDF view.
- **Immutable Audit Trail:** Log of every transaction and entity mutation with actor details.
