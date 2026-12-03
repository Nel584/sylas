# REST API

Base URL: `/api`

## Authentication

### `POST /auth/login`

Sign in with email and password. This endpoint does not send an SMS code.

```json
{
  "email": "customer@example.com",
  "password": "strong-password"
}
```

Returns a JWT and safe user profile. Unknown emails and incorrect passwords receive the same generic error.

### `POST /auth/otp/request`

```json
{
  "flow": "register",
  "email": "provider@example.com",
  "password": "strong-password",
  "role": "provider",
  "name": "Full name",
  "phone": "+2290123456789"
}
```

For registration, provide `role`, a password of at least eight characters, and an international-format phone. Providers and enterprises must also provide `name`; customer display names are derived from the email. The phone is used only to confirm signup, not for normal sign-in.

The response contains a short-lived `requestId`. If the account exists and has a phone, the gateway sends a six-digit SMS code. Registration does not create an account until that code is verified.

### `POST /auth/otp/verify`

```json
{
  "requestId": "uuid",
  "code": "123456"
}
```

A successful verification consumes the code, creates the account with the chosen password, and returns a JWT and safe user profile. Codes expire after five minutes, allow at most five attempts, and can only be used once. Configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER` on the gateway to enable signup verification by SMS.

Authenticated requests use `Authorization: Bearer <token>`. After verifying the JWT signature, the gateway reloads the account from PostgreSQL for every protected request and authorizes with its current active state and role. `GET /auth/me` returns that current safe user profile.

## Services

- `GET /services` — search and filter the service catalog.
- `GET /services/categories` — active categories.
- `GET /services/:id` — service and provider details.
- `GET /services/mine` — provider-only owned services.
- `POST /services` — provider-only service publishing; the provider ID comes from the JWT.

Supported query parameters are passed to the data service, including `search`, `category`, `city`, `provider`, `is_active` and `ordering`.

## Appointments

- `GET /appointments` — role-scoped appointments.
- `GET /appointments/:id` — role-scoped appointment details.
- `POST /appointments` — customer- or enterprise-only booking request.
- `PATCH /appointments/:id/status` — ownership-checked, role-specific status transition.

```json
{
  "service_id": "uuid",
  "date": "2026-08-02",
  "time": "10:30",
  "address": "Clifton Block 5, Karachi",
  "notes": "Please call before arrival."
}
```

Allowed transitions:

```text
pending -> confirmed | cancelled
confirmed -> in_progress | cancelled
in_progress -> completion_requested
completion_requested -> completed
completed -> terminal
cancelled -> terminal
```

Customers may cancel only their own pending or confirmed appointment, and may mark a visit completed only from `completion_requested`. Providers may confirm, start, request completion or cancel only appointments assigned to them. Administrators can view all appointments and cancel eligible visits, but cannot confirm, start or complete technician work. The gateway derives `customer_id`, `provider_id` and amount instead of trusting browser input.

## Administration

- `GET /admin/analytics` — admin-only marketplace aggregates.
- `GET /admin/users` — admin-only list of customer, provider and enterprise accounts (admin accounts are excluded).
- `PATCH /admin/users/:id/status` — admin-only reversible account activation toggle.

The status request body is `{"is_active": false}` to deactivate or `true` to reactivate. Deactivation invalidates existing sessions and preserves the user's history.

## Provider withdrawals

- `GET /withdrawals` — provider-only own requests and completed-service balance; admin-only list of all requests.
- `POST /withdrawals` — provider-only request against completed-service amounts not already reserved.
- `PATCH /withdrawals/:id` — admin-only review with `status: "paid"` or `"rejected"` and an optional `admin_note`.

Withdrawal processing is manual; the platform does not initiate Mobile Money transfers. Mark a request as paid only after completing the transfer. Rejected requests release their reserved amount.

## Health

- `GET /health` — gateway health.
- Django exposes `/health/` privately for orchestration.

## Real-time events

Clients authenticate Socket.IO using `auth.token`. The gateway verifies the current database account before placing the connection in `user:<user-id>`. Appointment changes are emitted to both the customer and provider rooms so either dashboard refreshes immediately. Event types include:

- `booking_created`
- `booking_status`
- `notification`
