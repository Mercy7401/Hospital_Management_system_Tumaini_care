# City Care Hospital: Hospital Management System (React frontend)

Admin UI with login, dashboard, departments, doctors, patients, appointments (list + calendar + slip),
medical records, prescriptions, change password, and **Billing with M-Pesa STK Push**.

## Run it (demo mode, no backend needed)

```bash
npm install
npm run dev          # http://localhost:5173
```
Sign in with any email and password. Demo data lives in `src/data/mock.js`.
In the Billing pay dialog, a phone number ending in `000` simulates the customer cancelling the prompt.

## Connect to Django

1. Copy `.env.example` to `.env` and set `VITE_API_URL=http://localhost:8000/api`
2. Add `http://localhost:5173` to `CORS_ALLOWED_ORIGINS` in Django.
3. Expose these endpoints (DRF, JWT):

| Frontend call | Endpoint |
|---|---|
| login | `POST /auth/login/` -> `{access}`; `GET /auth/me/` -> `{name, role, email}` |
| change password | `POST /auth/change-password/` `{current_password, new_password}` |
| lists / create / edit | `/departments/ /doctors/ /patients/ /appointments/ /medical-records/ /prescriptions/ /medicines/ /billing/invoices/ /billing/payments/` (GET, POST, PATCH `/<id>/`) |
| pay invoice | `POST /billing/invoices/<id>/pay/` `{phone, amount}` -> `{payment_id, message}` |
| poll payment | `GET /billing/payments/<id>/status/` -> `{status: pending|success|failed, receipt, message}` |
| Daraja callback | `POST /billing/mpesa/callback/` (public, called by Safaricom) |

Serializers must return the same field names as `src/data/mock.js`
(flattened names, e.g. `patient`, `patient_code`, `doctor`, `department`, `code`, and for invoices `amount`, `paid`, `status`, `patient_phone`).
Return plain lists or DRF pagination (`results`); the app reads both.

## Where to change things

- Hospital name: `src/config.js`
- Sidebar items and order: `src/components/Layout.jsx` (Billing sits under Change Password)
- Colours: Tailwind classes; the navy sidebar/login colours are `navy-900` / `navy-950` in `src/index.css`
- Every network call: `src/api.js`
