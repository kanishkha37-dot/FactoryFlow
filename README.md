# FactoryFlow

FactoryFlow is a React + TypeScript frontend prototype for a manufacturing ERP. Its fictional business records are shared across pages and saved in this browser's local storage, so demo transactions survive refreshes. Data does not sync across browsers or devices, and no API or database is connected.

Owners can reset demo data from **Settings → Reset Demo Data**. The reset restores the benchmark seed (finished goods 50 packets; flour 160 kg, cooking oil 30 L, spice mix 5 kg, pouches 500, and cartons 30) and clears subsequent demo orders, payments, production, dispatch, and stock-ledger movements. Demo accounts and application code are not affected. Clearing this site's local storage also restores the seed. Login identity is not persisted; users return to the login page after refresh.

## Run locally

```powershell
npm install
npm run dev
npm run build
```

## Demo accounts

All demo accounts use password `demo123`.

| Role | Email |
| --- | --- |
| Salesman | `salesman@factoryflow.demo` |
| Factory Admin | `admin@factoryflow.demo` |
| Production Supervisor | `production@factoryflow.demo` |
| Accountant/Auditor | `accountant@factoryflow.demo` |
| Owner | `owner@factoryflow.demo` |

## Role access

The central frontend permission matrix is in `src/auth/roles.ts`. Routes and sidebar entries use those permissions; individual write actions also check their relevant permission. Salesman records and customers are scoped to the logged-in demo identity. The accountant is read-only, factory admin is limited to operational administration, production is limited to production/inventory tasks, and owner has cross-department access.

This is client-side demo access control, not a security boundary. A connected backend must authenticate the caller and authorize each API endpoint using server-side permissions; hiding a page or action in this UI is not sufficient.
