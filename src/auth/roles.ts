export type Role =
  | 'Salesman'
  | 'Factory Admin'
  | 'Production Supervisor'
  | 'Accountant/Auditor'
  | 'Owner'

export type Permission =
  | 'dashboard'
  | 'orders.view'
  | 'orders.create'
  | 'orders.approve'
  | 'customers.view'
  | 'customers.manage'
  | 'products.view'
  | 'products.manage'
  | 'bom.view'
  | 'bom.manage'
  | 'production.view'
  | 'production.manage'
  | 'inventory.view'
  | 'inventory.manage'
  | 'finishedGoods.view'
  | 'ledger.view'
  | 'purchases.view'
  | 'purchases.manage'
  | 'cost.view'
  | 'invoices.view'
  | 'invoices.manage'
  | 'payments.view'
  | 'payments.manage'
  | 'reports.sales'
  | 'reports.gst'
  | 'reports.production'
  | 'reports.cost'
  | 'reports.owner'
  | 'audit.view'
  | 'users.manage'
  | 'settings.manage'

export interface DemoAccount {
  email: string
  password: string
  name: string
  role: Role
}

export const demoAccounts: DemoAccount[] = [
  { email: 'salesman@factoryflow.demo', password: 'demo123', name: 'Salesman A', role: 'Salesman' },
  { email: 'admin@factoryflow.demo', password: 'demo123', name: 'Factory Admin', role: 'Factory Admin' },
  { email: 'production@factoryflow.demo', password: 'demo123', name: 'Production Supervisor', role: 'Production Supervisor' },
  { email: 'accountant@factoryflow.demo', password: 'demo123', name: 'Accountant / Auditor', role: 'Accountant/Auditor' },
  { email: 'owner@factoryflow.demo', password: 'demo123', name: 'Factory Owner', role: 'Owner' },
]

export const rolePermissions: Record<Role, readonly Permission[]> = {
  Salesman: [
    'dashboard', 'orders.view', 'orders.create', 'customers.view', 'products.view',
    'finishedGoods.view', 'invoices.view',
  ],
  'Factory Admin': [
    'dashboard', 'orders.view', 'orders.create', 'orders.approve', 'customers.view',
    'customers.manage', 'products.view', 'products.manage', 'inventory.view', 'inventory.manage',
    'finishedGoods.view', 'purchases.view', 'purchases.manage', 'invoices.view',
    'invoices.manage', 'payments.view', 'payments.manage', 'users.manage', 'settings.manage',
  ],
  'Production Supervisor': [
    'dashboard', 'products.view', 'bom.view', 'bom.manage', 'production.view', 'production.manage',
    'inventory.view', 'inventory.manage', 'ledger.view', 'finishedGoods.view',
    'reports.production',
  ],
  'Accountant/Auditor': [
    'dashboard', 'orders.view', 'customers.view', 'products.view', 'inventory.view',
    'ledger.view', 'purchases.view', 'cost.view', 'invoices.view', 'payments.view',
    'reports.sales', 'reports.gst', 'reports.cost', 'audit.view',
  ],
  Owner: [
    'dashboard', 'orders.view', 'orders.create', 'orders.approve', 'customers.view',
    'customers.manage', 'products.view', 'products.manage', 'bom.view', 'bom.manage',
    'production.view', 'production.manage', 'inventory.view', 'inventory.manage', 'ledger.view',
    'purchases.view', 'purchases.manage', 'cost.view', 'invoices.view', 'invoices.manage',
    'payments.view', 'payments.manage', 'reports.sales', 'reports.gst', 'reports.production',
    'reports.cost', 'reports.owner', 'audit.view', 'users.manage', 'settings.manage',
    'finishedGoods.view',
  ],
}

export function hasPermission(role: Role | null, permission: Permission): boolean {
  return role !== null && rolePermissions[role].includes(permission)
}

export const roleHome: Record<Role, string> = {
  Salesman: '/dashboard',
  'Factory Admin': '/dashboard',
  'Production Supervisor': '/dashboard',
  'Accountant/Auditor': '/dashboard',
  Owner: '/dashboard',
}
