import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import {
  Organization,
  User,
  Role,
  Category,
  Account,
  Client,
  Project,
  Transaction,
  Invoice,
  FOUNDER_PERMISSIONS,
  FINANCE_PERMISSIONS,
  TEAM_MEMBER_PERMISSIONS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} from './models';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/zenoflow_business_manager';

async function seed() {
  console.log(' Starting database seed...');
  await mongoose.connect(MONGODB_URI);

  // Clear existing collections
  await Promise.all([
    Organization.deleteMany({}),
    User.deleteMany({}),
    Role.deleteMany({}),
    Category.deleteMany({}),
    Account.deleteMany({}),
    Client.deleteMany({}),
    Project.deleteMany({}),
    Transaction.deleteMany({}),
    Invoice.deleteMany({}),
  ]);
  console.log(' Cleared previous collections');

  // 1. Organization
  const org = await Organization.create({
    name: 'Zenoflow Automations Pvt Ltd',
    settings: {
      currency: 'INR',
      dateFormat: 'DD/MM/YYYY',
      financialYearStart: 4,
    },
    isActive: true,
  });
  console.log(` Created organization: ${org.name}`);

  // 2. Roles
  const founderRole = await Role.create({
    orgId: org._id,
    name: 'Founder',
    permissions: FOUNDER_PERMISSIONS,
    isSystem: true,
  });

  const financeRole = await Role.create({
    orgId: org._id,
    name: 'Finance Manager',
    permissions: FINANCE_PERMISSIONS,
    isSystem: true,
  });

  await Role.create({
    orgId: org._id,
    name: 'Team Member',
    permissions: TEAM_MEMBER_PERMISSIONS,
    isSystem: true,
  });
  console.log(' Created system roles');

  // 3. Admin & Team Users
  const passwordHash = await bcrypt.hash('Password123!', 12);
  const adminUser = await User.create({
    orgId: org._id,
    name: 'Vipul Naik (Founder)',
    email: 'admin@zenoflow.com',
    passwordHash,
    phone: '+91 9876543210',
    roleId: founderRole._id,
    isActive: true,
  });

  const financeUser = await User.create({
    orgId: org._id,
    name: 'Ananya Sharma (Finance)',
    email: 'finance@zenoflow.com',
    passwordHash,
    phone: '+91 9876543211',
    roleId: financeRole._id,
    isActive: true,
  });
  console.log(` Created founder user (${adminUser.email}) and finance user (${financeUser.email})`);

  // 4. Categories
  const categoryMap = new Map<string, mongoose.Types.ObjectId>();

  for (const name of DEFAULT_EXPENSE_CATEGORIES) {
    const cat = await Category.create({
      orgId: org._id,
      name,
      type: 'expense',
      isDefault: true,
      isActive: true,
    });
    categoryMap.set(`expense:${name}`, cat._id);
  }

  for (const name of DEFAULT_INCOME_CATEGORIES) {
    const cat = await Category.create({
      orgId: org._id,
      name,
      type: 'income',
      isDefault: true,
      isActive: true,
    });
    categoryMap.set(`income:${name}`, cat._id);
  }
  console.log(' Created default income & expense categories');

  // 5. Financial Accounts (Amounts in paise: ₹1 = 100 paise)
  const hdfc = await Account.create({
    orgId: org._id,
    name: 'HDFC Current Bank Account (Primary)',
    type: 'bank',
    openingBalancePaise: 50000000, // ₹5,00,000.00
    openingBalanceDate: new Date('2026-01-01'),
    description: 'Main operational bank account',
    isActive: true,
  });

  const icici = await Account.create({
    orgId: org._id,
    name: 'ICICI Reserve Account',
    type: 'bank',
    openingBalancePaise: 100000000, // ₹10,00,000.00
    openingBalanceDate: new Date('2026-01-01'),
    description: 'Emergency reserve & tax reserve fund',
    isActive: true,
  });

  const razorpay = await Account.create({
    orgId: org._id,
    name: 'Razorpay Gateway Balance',
    type: 'payment_gateway',
    openingBalancePaise: 4500000, // ₹45,000.00
    openingBalanceDate: new Date('2026-01-01'),
    description: 'Online client payment settlements',
    isActive: true,
  });

  const cash = await Account.create({
    orgId: org._id,
    name: 'Petty Cash',
    type: 'cash',
    openingBalancePaise: 2500000, // ₹25,000.00
    openingBalanceDate: new Date('2026-01-01'),
    description: 'Office petty cash drawer',
    isActive: true,
  });
  console.log(' Created bank & cash accounts');

  // 6. Clients
  const client1 = await Client.create({
    orgId: org._id,
    name: 'Apex Global Technologies',
    contactPerson: 'Vikram Malhotra',
    email: 'vikram@apextech.io',
    phone: '+91 9988776655',
    notes: 'Enterprise client for AI workflow systems',
    isActive: true,
  });

  const client2 = await Client.create({
    orgId: org._id,
    name: 'Meridian Logistics Corp',
    contactPerson: 'Pooja Hegde',
    email: 'pooja@meridianlogistics.in',
    phone: '+91 9911223344',
    notes: 'Fleet & supply chain automation contract',
    isActive: true,
  });

  const client3 = await Client.create({
    orgId: org._id,
    name: 'Vertex Health Care',
    contactPerson: 'Dr. Sameer Sen',
    email: 'sameer@vertexhealth.co',
    phone: '+91 9822334455',
    notes: 'Patient appointment bot & EHR automation',
    isActive: true,
  });
  console.log(' Created clients');

  // 7. Projects
  const project1 = await Project.create({
    orgId: org._id,
    clientId: client1._id,
    name: 'Omnichannel WhatsApp AI Assistant',
    type: 'fixed',
    agreedPricePaise: 45000000, // ₹4,50,000.00
    startDate: new Date('2026-01-15'),
    expectedCompletion: new Date('2026-04-15'),
    status: 'in_progress',
  });

  const project2 = await Project.create({
    orgId: org._id,
    clientId: client2._id,
    name: 'Supply Chain Dispatch Automation',
    type: 'retainer',
    agreedPricePaise: 12000000, // ₹1,20,000.00 / mo
    startDate: new Date('2026-02-01'),
    status: 'in_progress',
  });

  const project3 = await Project.create({
    orgId: org._id,
    clientId: client3._id,
    name: 'EHR Lead Capture & Booking Bot',
    type: 'fixed',
    agreedPricePaise: 30000000, // ₹3,00,000.00
    startDate: new Date('2026-02-15'),
    expectedCompletion: new Date('2026-05-15'),
    status: 'in_progress',
  });
  console.log(' Created projects');

  // 8. Transactions (Realistic revenue, payroll, software, cloud expenses)
  const catProjectIncome = categoryMap.get('income:Project Payment')!;
  const catConsulting = categoryMap.get('income:Consulting')!;
  const catDevPay = categoryMap.get('expense:Developer Payments')!;
  const catHosting = categoryMap.get('expense:Domain & Hosting')!;
  const catSoftware = categoryMap.get('expense:Software & AI Tools')!;
  const catOffice = categoryMap.get('expense:Office Expenses')!;

  const txns = [
    // Income 1
    {
      orgId: org._id,
      txnDate: new Date('2026-01-20'),
      type: 'income',
      amountPaise: 22500000, // ₹2,25,000
      categoryId: catProjectIncome,
      accountId: hdfc._id,
      clientId: client1._id,
      projectId: project1._id,
      paymentMethod: 'NEFT',
      referenceNumber: 'NEFT-APEX-98210',
      description: 'Milestone 1 Payment - WhatsApp AI Bot',
      createdBy: adminUser._id,
    },
    // Income 2
    {
      orgId: org._id,
      txnDate: new Date('2026-02-05'),
      type: 'income',
      amountPaise: 12000000, // ₹1,20,000
      categoryId: catConsulting,
      accountId: hdfc._id,
      clientId: client2._id,
      projectId: project2._id,
      paymentMethod: 'IMPS',
      referenceNumber: 'IMPS-MER-44120',
      description: 'February Retainer - Supply Chain Automation',
      createdBy: adminUser._id,
    },
    // Income 3
    {
      orgId: org._id,
      txnDate: new Date('2026-02-18'),
      type: 'income',
      amountPaise: 15000000, // ₹1,50,000
      categoryId: catProjectIncome,
      accountId: razorpay._id,
      clientId: client3._id,
      projectId: project3._id,
      paymentMethod: 'Razorpay UPI',
      referenceNumber: 'pay_N9Xm81LdZ',
      description: 'Deposit for EHR Booking Bot',
      createdBy: adminUser._id,
    },
    // Expense: Salaries / Dev payments
    {
      orgId: org._id,
      txnDate: new Date('2026-02-01'),
      type: 'expense',
      amountPaise: 9500000, // ₹95,000
      categoryId: catDevPay,
      accountId: hdfc._id,
      projectId: project1._id,
      paymentMethod: 'Bank Transfer',
      referenceNumber: 'SAL-FEB-001',
      description: 'Senior Fullstack AI Developer Contract',
      createdBy: adminUser._id,
    },
    // Expense: AWS Cloud Hosting
    {
      orgId: org._id,
      txnDate: new Date('2026-02-03'),
      type: 'expense',
      amountPaise: 1850000, // ₹18,500
      categoryId: catHosting,
      accountId: hdfc._id,
      paymentMethod: 'Credit Card',
      referenceNumber: 'AWS-INV-9923',
      description: 'AWS Production Kubernetes & Bedrock inference servers',
      createdBy: adminUser._id,
    },
    // Expense: OpenAI / Anthropic APIs & Tooling
    {
      orgId: org._id,
      txnDate: new Date('2026-02-10'),
      type: 'expense',
      amountPaise: 2450000, // ₹24,500
      categoryId: catSoftware,
      accountId: hdfc._id,
      paymentMethod: 'Credit Card',
      referenceNumber: 'OAI-INV-8120',
      description: 'OpenAI API Credits & GitHub Enterprise',
      createdBy: adminUser._id,
    },
    // Expense: Co-working office
    {
      orgId: org._id,
      txnDate: new Date('2026-02-12'),
      type: 'expense',
      amountPaise: 3500000, // ₹35,000
      categoryId: catOffice,
      accountId: hdfc._id,
      paymentMethod: 'UPI',
      referenceNumber: 'UPI-WEWORK-12',
      description: 'WeWork Bangalore 4-seat Dedicated Team Space',
      createdBy: adminUser._id,
    },
    // Transfer: Gateway settlement Razorpay -> HDFC
    {
      orgId: org._id,
      txnDate: new Date('2026-02-20'),
      type: 'transfer',
      amountPaise: 14500000, // ₹1,45,000
      accountId: razorpay._id,
      destAccountId: hdfc._id,
      paymentMethod: 'Internal Transfer',
      referenceNumber: 'RZP-SETTL-0982',
      description: 'Automated Razorpay daily payout batch settlement',
      createdBy: adminUser._id,
    },
  ];

  await Transaction.insertMany(txns);
  console.log(` Created ${txns.length} financial transactions & transfers`);

  // 9. Invoices
  await Invoice.create({
    orgId: org._id,
    invoiceNumber: 'INV-2026-001',
    clientId: client1._id,
    projectId: project1._id,
    invoiceDate: new Date('2026-01-18'),
    dueDate: new Date('2026-02-02'),
    subtotalPaise: 22500000,
    taxRatePct: 18,
    taxAmountPaise: 4050000,
    totalPaise: 26550000,
    paidAmountPaise: 22500000,
    status: 'partially_paid',
    notes: 'GST 18% applied. Remaining tax balance due.',
    createdBy: adminUser._id,
  });

  await Invoice.create({
    orgId: org._id,
    invoiceNumber: 'INV-2026-002',
    clientId: client2._id,
    projectId: project2._id,
    invoiceDate: new Date('2026-02-01'),
    dueDate: new Date('2026-02-15'),
    subtotalPaise: 12000000,
    taxRatePct: 18,
    taxAmountPaise: 2160000,
    totalPaise: 14160000,
    paidAmountPaise: 14160000,
    status: 'paid',
    notes: 'Paid in full via IMPS.',
    createdBy: adminUser._id,
  });

  await Invoice.create({
    orgId: org._id,
    invoiceNumber: 'INV-2026-003',
    clientId: client3._id,
    projectId: project3._id,
    invoiceDate: new Date('2026-02-15'),
    dueDate: new Date('2026-03-01'),
    subtotalPaise: 15000000,
    taxRatePct: 18,
    taxAmountPaise: 2700000,
    totalPaise: 17700000,
    paidAmountPaise: 0,
    status: 'sent',
    notes: 'Milestone 1 invoice pending client clearance.',
    createdBy: adminUser._id,
  });
  console.log(' Created sample invoices');

  console.log('\n=============================================');
  console.log(' SEED COMPLETED SUCCESSFULLY!');
  console.log(' Founder Credentials:');
  console.log('   Email:    admin@zenoflow.com');
  console.log('   Password: Password123!');
  console.log(' Finance Manager Credentials:');
  console.log('   Email:    finance@zenoflow.com');
  console.log('   Password: Password123!');
  console.log('=============================================\n');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
