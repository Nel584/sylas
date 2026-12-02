# HomeServe — Home-services marketplace and operations platform

HomeServe is a production-style full-stack booking system for customers, service providers and platform administrators. The interface is inspired by the clarity and service-first nature of established home-service marketplaces, while using an original visual system and a more operational dashboard experience.

## What is included

- Responsive React + Vite marketplace and dashboards.
- Customer discovery, filters, sorting and a two-step booking drawer.
- Customer appointment history, server-backed booking, eligible cancellation and recommendations.
- Provider-owned request queue, enforced status transitions and service publishing.
- Admin-only marketplace analytics, operational cancellation and CSV export.
- Seeded customer, provider and admin accounts that authenticate through the real API.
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

All seeded accounts use `Password123!`.

| Role | Email |
|---|---|
| Admin | `admin@homeserve.local` |
| Provider | `provider@homeserve.local` |
| Customer | `customer@homeserve.local` |

The three demo buttons perform real API logins using the seeded credentials. There is no client-side role switch or unauthenticated dashboard access.


## Authorization model

- **Customer:** browse services, create bookings for their own account, view only their appointments, cancel only `pending` or `confirmed` visits, and confirm completion only after the provider requests checkout.
- **Enterprise:** access a company-specific workspace and saved business profile, create delivery requests, view delivery status and review completed-delivery amounts and activity statistics.
- **Provider:** view only appointments assigned to their provider ID, publish services owned by that ID, progress jobs through `pending → confirmed → in_progress → completion_requested`, and request withdrawals against completed-service amounts; the customer then confirms `completed`.
- **Admin:** view platform-wide appointments and analytics, export reports, cancel eligible visits, deactivate or reactivate customer/provider/enterprise accounts, and review provider withdrawal requests. Admins cannot mark technician work complete.
- Status changes are emitted to both customer and provider Socket.IO rooms so each dashboard stays synchronized.

Provider withdrawals are requests for manual Mobile Money processing, not automatic transfers. A request is limited to completed-service amounts not already reserved by pending or paid requests. Administrators should mark a request as paid only after completing the transfer; rejected requests release the reserved amount. Account deactivation is reversible and preserves the account history.

The React application hides unauthorized routes, but the Express gateway is the enforcement boundary. Every protected request reloads the active account and current role from PostgreSQL before authorization, so a disabled account or changed role takes effect immediately. Provider IDs, customer IDs, prices and appointment ownership are derived or verified server-side.

## Account recovery

Password recovery is sent by email only. Configure `SMTP_URL` for the gateway to deliver verification codes; `EMAIL_FROM` can override the default sender and must be an address authorized by your SMTP provider. With Gmail, use an app password (not the account password), and URL-encode special characters in the SMTP URL, for example `smtps://user%40gmail.com:APP_PASSWORD@smtp.gmail.com:465`. For local PowerShell development, set `$env:SMTP_URL` and `$env:EMAIL_FROM` in the gateway terminal before starting it; Docker Compose reads these values from the root `.env` file. Recovery requests return an explicit service-unavailable error when `SMTP_URL` is empty. Codes expire after five minutes, are limited to five attempts, and can only be used once. Account registration supports an optional unique phone number in international format (`+229…`), which can also be used to sign in; password recovery still requires the account email address.

The contact form sends messages through the same SMTP transport to `CONTACT_EMAIL` (default: `Sylas08@outlook.fr`) and uses the sender's address as `Reply-To`. The form confirms success only when the SMTP server accepts the message; if SMTP is missing or sending fails, it displays an error and keeps the entered content.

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
