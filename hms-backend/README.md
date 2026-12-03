# City Care Hospital: Django backend (MySQL + M-Pesa STK Push)

REST API for the React frontend. JWT login by email, MySQL database, Daraja STK Push with a secured callback.

## 1. MySQL

Needs **MySQL 8.0.11+** or **MariaDB 10.5+** (Django 5.2 requirement; old XAMPP MariaDB 10.4 will not work).

```sql
CREATE DATABASE hms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- optional dedicated user instead of root:
CREATE USER 'hms'@'localhost' IDENTIFIED BY 'a-strong-password';
GRANT ALL PRIVILEGES ON hms.* TO 'hms'@'localhost';
```

## 2. Install and run (PowerShell)

```powershell
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env        # then edit .env (SECRET_KEY, DB_USER, DB_PASSWORD)
python manage.py makemigrations accounts hospital billing
python manage.py migrate
python manage.py seed_demo    # optional: demo data + admin@example.com / admin12345
python manage.py runserver
```
No demo data? Create your own admin instead: `python manage.py createsuperuser` (it asks for an email).
Admin site: http://localhost:8000/admin/ (enter medical records, prescriptions and medicines here).

## 3. Connect the frontend

In the frontend folder create `.env` with `VITE_API_URL=http://localhost:8000/api`, then restart `npm run dev`.

## 4. M-Pesa STK Push

1. Create an app at https://developer.safaricom.co.ke and copy the **consumer key**, **consumer secret**, **shortcode** and **passkey** into `.env`.
2. Safaricom must reach your server, and it cannot reach `localhost`. Run `ngrok http 8000`, then set
   `MPESA_CALLBACK_BASE=https://<your-subdomain>.ngrok-free.app` and add that host to `ALLOWED_HOSTS` (and `CSRF_TRUSTED_ORIGINS`).
   Set `MPESA_CALLBACK_SECRET` to a long random string. Restart Django after editing `.env`.
3. In the app: Billing -> pick an unpaid invoice -> Pay with M-Pesa.

How a payment flows:
`POST /billing/invoices/<id>/pay/` -> Safaricom sends the PIN prompt -> the customer enters the PIN -> Safaricom calls
`/billing/mpesa/callback/<secret>/` -> the invoice is marked paid and the receipt is stored. The frontend polls
`/billing/payments/<id>/status/`. If the callback has not arrived after 20 seconds, the status endpoint asks Safaricom directly.

**Sandbox vs real phones:** `MPESA_ENV=sandbox` never sends a prompt to a real handset; test it with the test number and
simulator on the Daraja portal. To prompt real customers, go live on Daraja with your own Paybill/Till, use the
production keys, and set `MPESA_ENV=production` (`MPESA_TRANSACTION_TYPE=CustomerBuyGoodsOnline` for a Till).

## 5. Before production

`DEBUG=False`, real `ALLOWED_HOSTS`, HTTPS, a strong `SECRET_KEY`, a dedicated MySQL user, and change the demo admin password.
Billing endpoints are limited to users with the **admin** or **cashier** role (set in the admin site).

## API summary

| Endpoint | Notes |
|---|---|
| `POST /api/auth/login/` | `{email, password}` -> `{access, refresh}` |
| `GET /api/auth/me/`, `POST /api/auth/change-password/` | |
| `/api/departments/ doctors/ patients/ appointments/` | list, create, PATCH (no delete) |
| `/api/medical-records/ prescriptions/ medicines/` | read-only |
| `/api/billing/invoices/` | list, create |
| `/api/billing/invoices/<id>/pay/` | send STK Push |
| `/api/billing/payments/` and `/<id>/status/` | list; poll |
| `/api/billing/mpesa/callback/<secret>/` | Safaricom only |
