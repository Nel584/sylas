# HomeServe — Home-services marketplace and operations platform

HomeServe is a production-style full-stack booking system for customers, service providers and platform administrators. The interface is inspired by the clarity and service-first nature of established home-service marketplaces, while using an original visual system and a more operational dashboard experience.

## What is included

- Responsive React + Vite marketplace and dashboards.
- Customer discovery, filters, sorting and a two-step booking drawer.
- Customer appointment history, server-backed booking, eligible cancellation and recommendations.
- Provider-owned request queue, enforced status transitions and service publishing.
- Admin-only marketplace analytics, operational cancellation and CSV export.
- SMS one-time-code sign-in and role-specific account registration.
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

Password-based sign-in is no longer used. Set `DEMO_ADMIN_PHONE`, `DEMO_PROVIDER_PHONE`, and/or `DEMO_CUSTOMER_PHONE` to real, reachable numbers in international format before running `seed_demo`; the code is sent to that number by SMS. New users can register from the site and verify their phone during signup. Configure Twilio on the gateway before testing OTP delivery. Never use example numbers for production accounts.


## Authorization model

- **Customer:** browse services, create bookings for their own account, view only their appointments, cancel only `pending` or `confirmed` visits, and confirm completion only after the provider requests checkout.
- **Enterprise:** access a company-specific workspace and saved business profile, create delivery requests, view delivery status and review completed-delivery amounts and activity statistics.
- **Provider:** view only appointments assigned to their provider ID, publish services owned by that ID, progress jobs through `pending → confirmed → in_progress → completion_requested`, and request withdrawals against completed-service amounts; the customer then confirms `completed`.
- **Admin:** view platform-wide appointments and analytics, export reports, cancel eligible visits, deactivate or reactivate customer/provider/enterprise accounts, and review provider withdrawal requests. Admins cannot mark technician work complete.
- Status changes are emitted to both customer and provider Socket.IO rooms so each dashboard stays synchronized.

Provider withdrawals are requests for manual Mobile Money processing, not automatic transfers. A request is limited to completed-service amounts not already reserved by pending or paid requests. Administrators should mark a request as paid only after completing the transfer; rejected requests release the reserved amount. Account deactivation is reversible and preserves the account history.

The React application hides unauthorized routes, but the Express gateway is the enforcement boundary. Every protected request reloads the active account and current role from PostgreSQL before authorization, so a disabled account or changed role takes effect immediately. Provider IDs, customer IDs, prices and appointment ownership are derived or verified server-side.

## SMS sign-in and signup

Sign-in and signup use SMS one-time codes through Twilio; passwords are not requested. Customers provide email and phone at signup; providers provide email, full name, and phone; enterprises provide email, company name, and phone. Every role signs in using email followed by a code sent to the registered phone. Configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER` in the gateway environment. Codes expire after five minutes, allow five attempts, and can only be used once. If a user loses access to their registered phone, an administrator must update the phone number before they can receive a new code.

The contact form sends messages through SMTP to `CONTACT_EMAIL` (default: `Sylas08@outlook.fr`) and uses the sender's address as `Reply-To`. Configure `SMTP_URL` and `EMAIL_FROM` for contact messages. The form confirms success only when the SMTP server accepts the message.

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
$env:DEMO_ADMIN_PHONE = "replace-with-admin-phone-in-E164-format"
$env:DEMO_PROVIDER_PHONE = "replace-with-provider-phone-in-E164-format"
$env:DEMO_CUSTOMER_PHONE = "replace-with-customer-phone-in-E164-format"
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

Replace the example phone values with real numbers you control, in international format (for example `+229…`), before running the seed command.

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
