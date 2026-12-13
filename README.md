# HomeServe — Home-services marketplace and operations platform

HomeServe is a production-style full-stack booking system for customers, service providers and platform administrators. The interface is inspired by the clarity and service-first nature of established home-service marketplaces, while using an original visual system and a more operational dashboard experience.

## What is included

- Responsive React + Vite marketplace and dashboards.
- Customer discovery, filters, sorting and a two-step booking drawer.
- Customer appointment history, server-backed booking, eligible cancellation and recommendations.
- Provider-owned request queue, enforced status transitions and service publishing.
- Admin-only marketplace analytics, operational cancellation and CSV export.
- Email-and-password sign-in and immediate role-specific registration.
- Express API gateway with JWT, bcrypt, role authorization, rate limits and Socket.IO.
- Django REST Framework data service with Django ORM and PostgreSQL.
- Collision-safe provider slots, immutable booking ownership and role-specific transition policies.
- Docker Compose, service health checks, seeded accounts and documentation.

## Architecture

```mermaid
flowchart LR
    B[Browser / React] -->|REST + JWT| N[Node.js API Gateway]
    B <-->|Socket.IO| N
    N -->|X-Internal-Key| D[Django Data Service]
    D -->|Django ORM| P[(PostgreSQL)]
    N -->|OTP SMS| S[Twilio]
    N -->|Optional SMTP| E[Email Provider]
```

The Node.js gateway owns the public contract, authentication, authorization and real-time communication. Django remains private and owns relational persistence and business data access.

## Docker health checks

The Django data-service exposes a lightweight `/health/` endpoint implemented with plain Django rather than Django REST Framework. This keeps orchestration health checks independent from authentication, database queries, and DRF renderer setup. The private `/internal/` API remains protected by `X-Internal-Key`.

## Run with Docker

```bash
cp .env.example .env
# Replace every development secret in .env
docker compose up --build
```

Open `http://localhost:4000`.

### Test the Sylas delivery tracking flow

The data-service startup runs `seed_sylas_demo` and creates or preserves clearly
labelled demonstration records for two couriers. The examples cover pending,
confirmed, in-transit, awaiting-customer-confirmation, delivered, failed and
cancelled deliveries, GPS route points, vehicle verification states, incidents,
Mobile Money statuses and customer reviews. The GPS positions and addresses are
simulated; they are for local testing only.

| Role | Email | Initial password |
|---|---|---|
| Administrator | `admin@demo.sylas.local` | `SylasDemo2026!` |
| Courier (motorcycle) | `livreur@demo.sylas.local` | `SylasDemo2026!` |
| Courier (bicycle) | `livreur-velo@demo.sylas.local` | `SylasDemo2026!` |
| Customer | `client@demo.sylas.local` | `SylasDemo2026!` |
| Customer 2 | `client-2@demo.sylas.local` | `SylasDemo2026!` |

The seed command is safe to rerun: it keeps existing demo accounts and deliveries,
and adds missing route points, status events, payments and ratings without
duplicating them. In a local Django setup, run `python manage.py seed_sylas_demo`
after migrations and `seed_demo`.

If you previously built an older data-service image, rebuild it once without cache:

```bash
docker compose build --no-cache data-service
docker compose up --build
```

If Gunicorn starts but Compose still marks the data service unhealthy, the included
health check uses a direct `127.0.0.1` probe and a startup grace period. Recreate
the stack so the updated health-check definition is applied:

```bash
docker compose down
docker compose up --build -d
docker compose ps
```

### Demo accounts

| Role | Email |
|---|---|
| Admin | `admin@homeserve.local` |
| Provider | `provider@homeserve.local` |
| Customer | `customer@homeserve.local` |

Demo accounts use `Password123!`. New accounts provide an email and password; enterprise accounts also provide a company name. Customer and provider display names are derived from their email, and a phone number is not required. Successful signup opens the role-specific space immediately. Existing users created before passwords were added must use password recovery once to set a password; ensure SMTP is configured for that flow.


## Authorization model

- **Customer:** browse services, create bookings for their own account, view only their appointments, cancel only `pending` or `confirmed` visits, and confirm completion only after the provider requests checkout.
- **Enterprise:** access a company-specific workspace and saved business profile, create delivery requests, view delivery status and review completed-delivery amounts and activity statistics.
- **Provider:** view only appointments assigned to their provider ID, publish services owned by that ID, progress jobs through `pending → confirmed → in_progress → completion_requested`, and request withdrawals against completed-service amounts; the customer then confirms `completed`.
- **Admin:** view platform-wide appointments and analytics, export reports, confirm pending visits, cancel eligible visits, validate provider completion requests, deactivate/reactivate or permanently delete customer/provider/enterprise accounts individually or in bulk, and review provider withdrawal requests. Deletion also removes linked appointments, services and withdrawal requests. Admin accounts are excluded from bulk deletion. Admins cannot start technician work.
- Status changes are emitted to both customer and provider Socket.IO rooms so each dashboard stays synchronized.

Provider withdrawals are requests for manual Mobile Money processing, not automatic transfers. A request is limited to completed-service amounts not already reserved by pending or paid requests. Administrators should mark a request as paid only after completing the transfer; rejected requests release the reserved amount. Account deactivation is reversible and preserves the account history.

The React application hides unauthorized routes, but the Express gateway is the enforcement boundary. Every protected request reloads the active account and current role from PostgreSQL before authorization, so a disabled account or changed role takes effect immediately. Provider IDs, customer IDs, prices and appointment ownership are derived or verified server-side.

## Sign-in and signup

All roles sign in with their email and password. Signup asks for an email and password; enterprise accounts also provide a company name. Customer and provider display names are derived from the email address, and phone numbers are optional. Successful registration creates a session and opens the account's workspace immediately. Additional service, business and legal details can be added from the relevant workspace. Existing accounts created before password signup should use password recovery once to set a password.

The contact form opens a WhatsApp conversation with `+229 01 45 01 70 53` and pre-fills the message with the sender's contact details. The sender must confirm the message in WhatsApp. The email link remains available as an alternative contact method. SMTP is still used for account password recovery.

## Local development

On Windows, run the Django data service, Node gateway, and React application in three separate terminals. The web app forwards `/api` requests to the gateway on port `4000`; registration and login will fail if that gateway is not running.

### Django data service

```bash
cd services/data-service
py -m venv .venv
.venv\Scripts\activate
python -m pip install Django==5.1.5 djangorestframework==3.15.2 django-filter==24.3 bcrypt==4.2.1 whitenoise==6.8.2
$env:USE_SQLITE = "true"
$env:INTERNAL_SERVICE_KEY = "development-internal-key-change-me"
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000
```

For PostgreSQL, omit `USE_SQLITE` and set the `POSTGRES_*` environment variables.

### Node gateway

```powershell
cd services/gateway
npm install
$env:DATA_SERVICE_URL = "http://localhost:8000"
$env:INTERNAL_SERVICE_KEY = "development-internal-key-change-me"
$env:JWT_SECRET = "development-jwt-secret-change-me-123456"
$env:TWILIO_ACCOUNT_SID = "your-twilio-account-sid"
$env:TWILIO_AUTH_TOKEN = "your-twilio-auth-token"
$env:TWILIO_FROM_NUMBER = "your-twilio-sms-enabled-number"
npm run dev
```

### React application

```bash
cd apps/web
npm install
npm run dev
```

Vite proxies `/api` and Socket.IO traffic to `http://localhost:4000`.

## Tests

```bash
cd services/data-service
USE_SQLITE=true python manage.py test

cd ../gateway
npm test
```

## Repository structure

```text
apps/web/                 React marketplace and role dashboards
services/gateway/         Public Express API, auth and Socket.IO
services/data-service/    Private Django ORM data service
docs/                     Product, API, model and deployment docs
docker-compose.yml        PostgreSQL and application orchestration
```

## Documentation

- [Project proposal](docs/PROPOSAL.md)
- [REST API](docs/API.md)
- [Data model](docs/DATA_MODEL.md)
- [UI system](docs/UI_SYSTEM.md)
- [Deployment](docs/DEPLOYMENT.md)
