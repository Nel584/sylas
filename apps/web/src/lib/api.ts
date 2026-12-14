import type { AdminDriverAssignments, AdminDriverRatingItem, AdminRecord, AdminTrackingDriver, AdminTrackingOverview, AdminUser, Analytics, Appointment, Category, CourierDocumentKind, CourierProfile, CourierTransport, DeliveryIncident, DeliveryRating, DeliveryRoutePoint, DriverLocation, EnterpriseProfile, GeoCoordinates, MobileMoneyPayment, Service, User, VehicleSummary, VehicleVerificationStatus, WithdrawalRequest } from './types';

const API_URL = import.meta.env.VITE_API_URL ?? '/api';
const fallbackImage = 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&q=80';

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem('homeserve_token');
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({ message: '' }));
    const serverMessage = typeof payload.message === 'string' ? payload.message : '';
    const message = /<!doctype\s+html|<html\b|<head\b/i.test(serverMessage)
      ? `Le serveur rencontre une erreur (${response.status}). Réessayez dans quelques instants.`
      : serverMessage || 'Une erreur inattendue est survenue.';
    throw new Error(message);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function fetchAdminDriverPhotoUrl(driverId: string): Promise<string | null> {
  const token = localStorage.getItem('homeserve_token');
  if (!token) return null;
  const response = await fetch(`${API_URL}/admin/drivers/${driverId}/photo`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  return URL.createObjectURL(await response.blob());
}

const durationLabel = (minutes: number) => {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours} h` : `${minutes} min`;
};

export function mapUser(raw: Record<string, unknown>): User {
  const name = String(raw.name ?? 'Utilisateur Sylas');
  return {
    id: String(raw.id),
    name,
    email: String(raw.email),
    phone: raw.phone ? String(raw.phone) : null,
    role: raw.role as User['role'],
    city: String(raw.city ?? ''),
    avatar: name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    isActive: Boolean(raw.is_active ?? true),
  };
}

export function mapEnterpriseProfile(raw: Record<string, unknown>): EnterpriseProfile {
  return {
    businessName: String(raw.business_name ?? ''),
    sector: String(raw.sector ?? ''),
    rccm: String(raw.rccm ?? ''),
    foundedOn: String(raw.founded_on ?? ''),
    description: String(raw.description ?? ''),
    phone: String(raw.phone ?? ''),
    email: String(raw.email ?? ''),
    address: String(raw.address ?? ''),
    businessDays: String(raw.business_days ?? ''),
    opensAt: String(raw.opens_at ?? '').slice(0, 5),
    closesAt: String(raw.closes_at ?? '').slice(0, 5),
    website: String(raw.website ?? ''),
    logoUrl: String(raw.logo_url ?? ''),
    coverUrl: String(raw.cover_url ?? ''),
    verified: Boolean(raw.verified),
  };
}

export function mapGeoCoordinates(raw: unknown): GeoCoordinates | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const latitude = Number(row.latitude);
  const longitude = Number(row.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { latitude, longitude };
}

export function mapDriverLocation(raw: unknown): DriverLocation | null {
  const coords = mapGeoCoordinates(raw);
  if (!coords) return null;
  const row = raw as Record<string, unknown>;
  return {
    ...coords,
    accuracyM: row.accuracy_m == null ? null : Number(row.accuracy_m),
    updatedAt: String(row.updated_at ?? ''),
  };
}

const parseTransportModes = (raw: unknown): CourierTransport[] => Array.isArray(raw)
  ? raw.filter((mode): mode is CourierTransport => mode === 'motorcycle' || mode === 'car' || mode === 'bicycle')
  : [];

export function mapCourierProfile(raw: Record<string, unknown>): CourierProfile {
  const rawDocuments = raw.documents && typeof raw.documents === 'object' && !Array.isArray(raw.documents)
    ? raw.documents as Record<string, unknown>
    : {};
  const kinds: CourierDocumentKind[] = ['identity_document', 'identity_photo', 'driver_license_document', 'motorcycle_document', 'car_document'];
  const documents = Object.fromEntries(kinds.map((kind) => {
    const value = rawDocuments[kind] && typeof rawDocuments[kind] === 'object' && !Array.isArray(rawDocuments[kind])
      ? rawDocuments[kind] as Record<string, unknown>
      : {};
    return [kind, { uploaded: Boolean(value.uploaded), fileName: String(value.file_name ?? '') }];
  })) as CourierProfile['documents'];
  const transportModes = parseTransportModes(raw.transport_modes);
  return {
    fullName: String(raw.full_name ?? ''),
    phone: String(raw.phone ?? ''),
    transportModes,
    documents,
    location: mapDriverLocation(raw.location),
    vehicleMakeModel: String(raw.vehicle_make_model ?? ''),
    vehicleRegistration: String(raw.vehicle_registration ?? ''),
    vehicleVerificationStatus: (raw.vehicle_verification_status ?? 'unverified') as VehicleVerificationStatus,
  };
}

export function mapCategory(raw: Record<string, unknown>): Category {
  const rawName = String(raw.name);
  const frenchNames: Record<string, string> = {
    cleaning: 'Nettoyage',
    'appliance repair': 'Réparation d’appareils',
    electrical: 'Électricité',
    plumbing: 'Plomberie',
  };
  return {
    id: String(raw.id),
    name: frenchNames[rawName.toLocaleLowerCase()] ?? rawName,
    icon: String(raw.icon ?? 'Sparkles'),
    description: String(raw.description ?? ''),
  };
}

export function mapService(raw: Record<string, unknown>): Service {
  const durationMinutes = Number(raw.duration_minutes ?? 60);
  const rawCategoryName = String(raw.category_name ?? raw.category);
  const categoryNames: Record<string, string> = {
    cleaning: 'Nettoyage',
    'appliance repair': 'Réparation d’appareils',
    electrical: 'Électricité',
    plumbing: 'Plomberie',
  };
  return {
    id: String(raw.id),
    providerId: String(raw.provider),
    title: String(raw.title),
    category: String(raw.category),
    categoryName: categoryNames[rawCategoryName.toLocaleLowerCase()] ?? rawCategoryName,
    city: String(raw.city),
    price: Number(raw.price),
    priceUnit: String(raw.price_unit ?? 'visit'),
    rating: Number(raw.rating ?? 0),
    reviews: Number(raw.review_count ?? 0),
    durationMinutes,
    duration: durationLabel(durationMinutes),
    provider: String(raw.provider_name ?? 'Livreur Sylas'),
    transportModes: parseTransportModes(raw.transport_modes),
    verified: Boolean(raw.provider_verified),
    image: String(raw.image_url || fallbackImage),
    description: String(raw.description ?? ''),
    isActive: Boolean(raw.is_active ?? true),
  };
}

export function mapWithdrawalRequest(raw: Record<string, unknown>): WithdrawalRequest {
  return {
    id: String(raw.id),
    providerId: String(raw.provider),
    providerName: String(raw.provider_name ?? ''),
    providerEmail: String(raw.provider_email ?? ''),
    amount: Number(raw.amount),
    payoutPhone: String(raw.payout_phone),
    status: raw.status as WithdrawalRequest['status'],
    adminNote: String(raw.admin_note ?? ''),
    createdAt: String(raw.created_at),
    processedAt: raw.processed_at ? String(raw.processed_at) : null,
  };
}

export function mapAdminUser(raw: Record<string, unknown>): AdminUser {
  return {
    id: String(raw.id),
    name: String(raw.name),
    email: String(raw.email),
    phone: raw.phone ? String(raw.phone) : null,
    role: raw.role as AdminUser['role'],
    city: String(raw.city ?? ''),
    isActive: Boolean(raw.is_active),
    createdAt: String(raw.created_at),
  };
}

export function mapAdminDriverAssignments(raw: Record<string, unknown>): AdminDriverAssignments {
  if (!Array.isArray(raw.assigned_drivers) || !Array.isArray(raw.service_only_drivers)) {
    throw new Error('Les données des livreurs reçues sont incomplètes.');
  }

  const assignedDrivers = raw.assigned_drivers.map((value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Une affectation de livreur reçue est invalide.');
    }
    const driver = value as Record<string, unknown>;
    if (!Array.isArray(driver.deliveries)) {
      throw new Error('La liste des livraisons affectées est invalide.');
    }
    return {
      id: String(driver.id),
      name: String(driver.name),
      phone: driver.phone ? String(driver.phone) : null,
      city: String(driver.city ?? ''),
      hasPhoto: Boolean(driver.has_photo),
      transportModes: parseTransportModes(driver.transport_modes),
      vehicleMakeModel: String(driver.vehicle_make_model ?? ''),
      vehicleRegistration: String(driver.vehicle_registration ?? ''),
      vehicleVerificationStatus: (driver.vehicle_verification_status ?? 'unverified') as VehicleVerificationStatus,
      vehicleVerifiedAt: driver.vehicle_verified_at ? String(driver.vehicle_verified_at) : null,
      vehicleVerificationNote: String(driver.vehicle_verification_note ?? ''),
      hasVehicleDocument: Boolean(driver.has_vehicle_document),
      hasDriverLicense: Boolean(driver.has_driver_license),
      rating: driver.rating == null || driver.rating === '' ? null : Number(driver.rating),
      reviewCount: Number(driver.review_count ?? 0),
      ratings: Array.isArray(driver.ratings)
        ? (driver.ratings as Array<Record<string, unknown>>).map((item): AdminDriverRatingItem => ({
            id: String(item.id),
            appointmentId: String(item.appointment_id),
            rating: Number(item.rating),
            comment: String(item.comment ?? ''),
            customerName: String(item.customer_name ?? 'Client'),
            createdAt: String(item.created_at ?? ''),
          }))
        : [],
      deliveries: driver.deliveries.map((delivery) => {
        if (!delivery || typeof delivery !== 'object' || Array.isArray(delivery)) {
          throw new Error('Une livraison affectée reçue est invalide.');
        }
        return mapAppointment(delivery as Record<string, unknown>);
      }),
    };
  });

  const serviceOnlyDrivers = raw.service_only_drivers.map((value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Un profil de livreur reçu est invalide.');
    }
    const driver = value as Record<string, unknown>;
    return {
      id: String(driver.id),
      name: String(driver.name),
      phone: driver.phone ? String(driver.phone) : null,
      city: String(driver.city ?? ''),
      serviceCount: Number(driver.service_count),
    };
  });

  return { assignedDrivers, serviceOnlyDrivers };
}

export function mapAppointment(raw: Record<string, unknown>): Appointment {
  return {
    id: String(raw.id),
    serviceId: String(raw.service_id),
    serviceTitle: String(raw.service_title),
    serviceDurationMinutes: Number(raw.service_duration_minutes ?? 0),
    providerId: String(raw.provider_id),
    provider: String(raw.provider_name),
    providerFullName: String(raw.provider_full_name ?? raw.provider_name ?? ''),
    providerPhone: raw.provider_phone ? String(raw.provider_phone) : null,
    providerHasPhoto: Boolean(raw.provider_has_photo),
    customerId: String(raw.customer_id),
    customer: String(raw.customer_name),
    customerEmail: String(raw.customer_email ?? ''),
    customerPhone: raw.customer_phone ? String(raw.customer_phone) : null,
    providerEmail: String(raw.provider_email ?? ''),
    date: String(raw.date),
    time: String(raw.time).slice(0, 5),
    createdAt: String(raw.created_at ?? ''),
    status: raw.status as Appointment['status'],
    address: String(raw.address),
    notes: String(raw.notes ?? ''),
    pickupContactName: String(raw.pickup_contact_name ?? ''),
    pickupContactPhone: String(raw.pickup_contact_phone ?? ''),
    pickupCity: String(raw.pickup_city ?? ''),
    pickupDistrict: String(raw.pickup_district ?? ''),
    pickupAddress: String(raw.pickup_address ?? ''),
    recipientName: String(raw.recipient_name ?? ''),
    recipientPhone: String(raw.recipient_phone ?? ''),
    destinationCity: String(raw.destination_city ?? ''),
    destinationDistrict: String(raw.destination_district ?? ''),
    destinationAddress: String(raw.destination_address ?? ''),
    packageType: (raw.package_type ?? '') as Appointment['packageType'],
    requestedTransportMode: raw.requested_transport_mode === 'motorcycle' || raw.requested_transport_mode === 'car' || raw.requested_transport_mode === 'bicycle'
      ? raw.requested_transport_mode
      : '',
    amount: raw.amount == null ? null : Number(raw.amount),
    pickupDepartureAt: raw.pickup_departure_at ? String(raw.pickup_departure_at) : null,
    pickupDepartedAt: raw.pickup_departed_at ? String(raw.pickup_departed_at) : null,
    pickupArrivedAt: raw.pickup_arrived_at ? String(raw.pickup_arrived_at) : null,
    parcelCollectedAt: raw.parcel_collected_at ? String(raw.parcel_collected_at) : null,
    deliveryDepartedAt: raw.delivery_departed_at ? String(raw.delivery_departed_at) : null,
    destinationArrivedAt: raw.destination_arrived_at ? String(raw.destination_arrived_at) : null,
    parcelHandedOverAt: raw.parcel_handed_over_at ? String(raw.parcel_handed_over_at) : null,
    scheduledDeadlineAt: raw.scheduled_deadline_at ? String(raw.scheduled_deadline_at) : null,
    nextDeliveryEvent: raw.next_delivery_event ? String(raw.next_delivery_event) : null,
    actualStartAt: raw.actual_start_at ? String(raw.actual_start_at) : null,
    pickupDepartureWeather: String(raw.pickup_departure_weather ?? ''),
    deliveryDepartureAt: raw.delivery_departure_at ? String(raw.delivery_departure_at) : null,
    deliveryDepartureWeather: String(raw.delivery_departure_weather ?? ''),
    actualEndAt: raw.actual_end_at ? String(raw.actual_end_at) : null,
    assignedVehicle: String(raw.assigned_vehicle ?? ''),
    usedTransportMode: raw.used_transport_mode === 'motorcycle' || raw.used_transport_mode === 'car' || raw.used_transport_mode === 'bicycle'
      ? raw.used_transport_mode
      : '',
    isLate: raw.is_late == null ? null : Boolean(raw.is_late),
    driverLocation: mapDriverLocation(raw.driver_location),
    pickupCoordinates: mapGeoCoordinates(raw.pickup_coordinates),
    destinationCoordinates: mapGeoCoordinates(raw.destination_coordinates),
    routePoints: Array.isArray(raw.route_points)
      ? (raw.route_points as Array<Record<string, unknown>>)
          .map((point): DeliveryRoutePoint | null => {
            const coords = mapGeoCoordinates(point);
            if (!coords) return null;
            return {
              ...coords,
              accuracyM: point.accuracy_m == null ? null : Number(point.accuracy_m),
              recordedAt: String(point.recorded_at ?? ''),
            };
          })
          .filter((point): point is DeliveryRoutePoint => point !== null)
      : [],
    vehicleSummary: raw.vehicle_summary && typeof raw.vehicle_summary === 'object' && !Array.isArray(raw.vehicle_summary)
      ? ((): VehicleSummary => {
          const vs = raw.vehicle_summary as Record<string, unknown>;
          return {
            transportModes: parseTransportModes(vs.transport_modes),
            vehicleType: String(vs.vehicle_type ?? ''),
            makeModel: String(vs.make_model ?? ''),
            registration: String(vs.registration ?? ''),
            verificationStatus: (vs.verification_status ?? 'unverified') as VehicleVerificationStatus,
            verifiedAt: vs.verified_at ? String(vs.verified_at) : null,
            verificationNote: String(vs.verification_note ?? ''),
            hasVehicleDocument: Boolean(vs.has_vehicle_document),
            hasDriverLicense: Boolean(vs.has_driver_license),
            vehicleState: String(vs.vehicle_state ?? ''),
          };
        })()
      : null,
    customerRating: raw.customer_rating && typeof raw.customer_rating === 'object' && !Array.isArray(raw.customer_rating)
      ? ((): DeliveryRating => {
          const cr = raw.customer_rating as Record<string, unknown>;
          return {
            id: String(cr.id ?? ''),
            rating: Number(cr.rating ?? 0),
            comment: String(cr.comment ?? ''),
            createdAt: String(cr.created_at ?? ''),
          };
        })()
      : null,
    incidents: Array.isArray(raw.incidents)
      ? (raw.incidents as Array<Record<string, unknown>>).map((inc): DeliveryIncident => ({
          id: String(inc.id ?? ''),
          title: String(inc.title ?? ''),
          kind: String(inc.kind ?? ''),
          description: String(inc.description ?? ''),
          startedAt: String(inc.started_at ?? ''),
          occurredAt: inc.occurred_at ? String(inc.occurred_at) : null,
          endedAt: String(inc.ended_at ?? ''),
          vehicle: String(inc.vehicle ?? ''),
          consequence: String(inc.consequence ?? ''),
          solution: String(inc.solution ?? ''),
          cause: String(inc.cause ?? ''),
        }))
      : [],
    payment: raw.payment ? {
      amount: Number((raw.payment as Record<string, unknown>).amount ?? 0),
      status: (raw.payment as Record<string, unknown>).status as MobileMoneyPayment['status'],
      reference: String((raw.payment as Record<string, unknown>).reference ?? ''),
      createdAt: String((raw.payment as Record<string, unknown>).created_at ?? ''),
    } : null,
    statusHistory: ((raw.status_history ?? []) as Array<Record<string, unknown>>).map((item) => ({
      id: String(item.id), status: item.status as Appointment['status'], changedAt: String(item.changed_at),
      changedByName: String(item.changed_by_name ?? ''), note: String(item.note ?? ''),
    })),
  };
}

export function mapMobileMoneyPayment(raw: Record<string, unknown>): MobileMoneyPayment {
  return {
    id: String(raw.id),
    reference: String(raw.reference),
    appointmentId: String(raw.appointment_id),
    deliveryTitle: String(raw.delivery_title ?? 'Livraison Sylas'),
    appointmentDate: String(raw.appointment_date ?? ''),
    appointmentStatus: raw.appointment_status as MobileMoneyPayment['appointmentStatus'],
    amount: Number(raw.amount),
    operator: raw.operator as MobileMoneyPayment['operator'],
    phoneMasked: String(raw.phone_masked),
    status: raw.status as MobileMoneyPayment['status'],
    receiptUrl: raw.receipt_url ? String(raw.receipt_url) : null,
    createdAt: String(raw.created_at),
  };
}

export function mapAnalytics(raw: Record<string, unknown>): Analytics {
  return {
    users: (raw.users as Analytics['users']) ?? [],
    appointmentsByStatus: ((raw.appointments_by_status ?? []) as Array<{ status: Analytics['appointmentsByStatus'][number]['status']; count: number }>),
    completedJobs: Number(raw.completed_jobs ?? 0),
    grossBookingValue: Number(raw.gross_booking_value ?? 0),
    activeServices: Number(raw.active_services ?? 0),
  };
}

export function mapAdminTrackingOverview(raw: Record<string, unknown>): AdminTrackingOverview {
  const deliveries = Array.isArray(raw.deliveries)
    ? (raw.deliveries as Array<Record<string, unknown>>).map(mapAppointment)
    : [];
  const drivers: AdminTrackingDriver[] = Array.isArray(raw.drivers)
    ? (raw.drivers as Array<Record<string, unknown>>).map((driver) => ({
        id: String(driver.id),
        name: String(driver.name ?? ''),
        businessName: String(driver.business_name ?? driver.name ?? ''),
        phone: driver.phone ? String(driver.phone) : null,
        city: String(driver.city ?? ''),
        transportModes: parseTransportModes(driver.transport_modes),
        location: mapDriverLocation(driver.location),
      }))
    : [];
  const records = Array.isArray(raw.records) ? (raw.records as AdminRecord[]) : [];
  return { deliveries, drivers, records };
}
