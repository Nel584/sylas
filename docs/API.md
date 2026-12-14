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

### `POST /auth/register`

```json
{
  "email": "provider@example.com",
  "password": "strong-password",
  "role": "provider"
}
```

Allowed roles are `customer`, `provider`, and `enterprise`. All require an email and a password of at least eight characters; enterprise accounts also require `name` for the company name. Phone numbers are optional and are not requested during signup. Customer and provider display names are derived from the email address. Successful registration creates the account and returns a JWT and safe user profile immediately. The endpoint is rate-limited, and duplicate email addresses are rejected.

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
  "date": "2027-01-15",
  "time": "10:30",
  "pickup_contact_name": "Awa",
  "pickup_contact_phone": "+2290102030405",
  "pickup_city": "Cotonou",
  "pickup_district": "Cadjehoun",
  "pickup_address": "Rue 123, près du marché",
  "recipient_name": "Moussa",
  "recipient_phone": "+2290506070809",
  "destination_city": "Cotonou",
  "destination_district": "Zogbo",
  "destination_address": "Rue des Palmiers",
  "package_type": "small",
  "requested_transport_mode": "motorcycle",
  "notes": "Appeler à l’arrivée."
}
```

`package_type` accepts `document`, `small`, `medium` or `large`. `requested_transport_mode` is required and accepts `motorcycle`, `bicycle` or `car`; it records the customer’s vehicle preference separately from the vehicle the provider actually uses. The pickup and destination contact details, city, district and address are validated separately; the two addresses must differ. The authenticated customer or enterprise identity and service provider are derived by the gateway, not accepted from the request body. Customers and enterprises can only read or update the status of their own appointments; providers see appointments assigned to them, and administrators can manage platform appointments.

The created appointment starts with status `pending`; its UUID `id` is the request reference. Since the current service tariffs do not calculate a reliable route-based price, its `amount` is `null` until confirmed and the provider must confirm the price before pickup. This request does not create a payment or claim that money was collected. The provider receives the delivery contact and route details needed to execute it.

Allowed transitions:

```text
pending -> confirmed | cancelled
confirmed -> in_progress | cancelled
in_progress -> completion_requested
completion_requested -> completed
completed -> terminal
cancelled -> terminal
```

Customers may cancel only their own pending or confirmed appointment, and may mark a visit completed only from `completion_requested`. Providers may confirm, start, request completion or cancel only appointments assigned to them. Administrators can confirm pending appointments, cancel pending or confirmed appointments, and validate completion requests; they cannot start technician work or change other statuses. The gateway derives `customer_id`, `provider_id` and amount instead of trusting browser input.

For deliveries, the assigned provider records route milestones through the server. `POST /appointments/:id/events` accepts `pickup_departure`, `pickup_arrival`, `parcel_collected`, `delivery_departure`, `destination_arrival` and `parcel_handed_over` in order. The existing status route also records departure and handover when the provider uses the corresponding status actions. `POST /appointments/:id/incidents` stores a provider-reported incident in the existing incident register. The server validates the authenticated provider against the assigned provider and supplies event timestamps; clients cannot submit event times.

## Payments

- `GET /payments` — customer- or enterprise-only list of the authenticated user's Mobile Money transactions, including reference, delivery, amount, operator, masked phone, status, and receipt URL when available.

Transactions remain `pending` until a payment provider securely confirms them. No current endpoint marks a transaction paid, failed, or refunded; no PIN or secret code is collected or stored.

## Administration

- `GET /admin/analytics` — admin-only marketplace aggregates.
- `GET /admin/users` — admin-only list of customer, provider and enterprise accounts (admin accounts are excluded).
- `GET /admin/drivers` — admin-only assigned-delivery data with driver name and phone, server-recorded route times, scheduled deadline, and linked incidents. These details are returned through admin-authorized endpoints only. Existing deliveries with no recorded event stay blank; the migration does not backfill timestamps.
- `PATCH /admin/users/:id/status` — admin-only reversible account activation toggle.
- `DELETE /admin/users/:id` — admin-only permanent deletion of a customer, provider or enterprise account and its linked appointments, services and withdrawal requests. Administrator accounts cannot be deleted.
- `DELETE /admin/users/delete-all` — admin-only permanent deletion of all customer, provider and enterprise accounts and their linked data. Administrator accounts are retained; the response includes `deleted_count`.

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
