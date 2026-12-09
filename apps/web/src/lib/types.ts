export type Role = 'customer' | 'provider' | 'enterprise' | 'admin';
export type AppointmentStatus = 'pending' | 'confirmed' | 'in_progress' | 'completion_requested' | 'completed' | 'failed' | 'cancelled';
export type WithdrawalStatus = 'pending' | 'paid' | 'rejected';
export type MobileMoneyOperator = 'mtn' | 'moov' | 'celtiis';
export type MobileMoneyPaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type PackageType = 'document' | 'small' | 'medium' | 'large';
export type CourierTransport = 'motorcycle' | 'car';
export type CourierDocumentKind = 'identity_document' | 'identity_photo' | 'driver_license_document' | 'motorcycle_document' | 'car_document';

export interface CourierDocument {
  uploaded: boolean;
  fileName: string;
}

export interface CourierProfile {
  fullName: string;
  phone: string;
  transportModes: CourierTransport[];
  documents: Record<CourierDocumentKind, CourierDocument>;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  city: string;
  avatar: string;
  isActive: boolean;
}

export interface EnterpriseProfile {
  businessName: string;
  sector: string;
  rccm: string;
  foundedOn: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  businessDays: string;
  opensAt: string;
  closesAt: string;
  website: string;
  logoUrl: string;
  coverUrl: string;
  verified: boolean;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export interface Service {
  id: string;
  providerId: string;
  title: string;
  category: string;
  categoryName: string;
  city: string;
  price: number;
  priceUnit: string;
  rating: number;
  reviews: number;
  durationMinutes: number;
  duration: string;
  provider: string;
  verified: boolean;
  image: string;
  description: string;
  isActive: boolean;
}

export interface Appointment {
  id: string;
  serviceId: string;
  serviceTitle: string;
  serviceDurationMinutes: number;
  providerId: string;
  provider: string;
  customerId: string;
  customer: string;
  customerEmail: string;
  providerEmail: string;
  date: string;
  time: string;
  createdAt: string;
  status: AppointmentStatus;
  address: string;
  notes: string;
  pickupContactName: string;
  pickupContactPhone: string;
  pickupCity: string;
  pickupDistrict: string;
  pickupAddress: string;
  recipientName: string;
  recipientPhone: string;
  destinationCity: string;
  destinationDistrict: string;
  destinationAddress: string;
  packageType: PackageType | '';
  amount: number | null;
  actualStartAt: string | null;
  actualEndAt: string | null;
  assignedVehicle: string;
  isLate: boolean | null;
  payment: { amount: number; status: MobileMoneyPaymentStatus; reference: string; createdAt: string } | null;
  statusHistory: Array<{ id: string; status: AppointmentStatus; changedAt: string; changedByName: string; note: string }>;
}

export interface MobileMoneyPayment {
  id: string;
  reference: string;
  appointmentId: string;
  deliveryTitle: string;
  appointmentDate: string;
  appointmentStatus: AppointmentStatus;
  amount: number;
  operator: MobileMoneyOperator;
  phoneMasked: string;
  status: MobileMoneyPaymentStatus;
  receiptUrl: string | null;
  createdAt: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
}

export interface Analytics {
  users: Array<{ role: Role; count: number }>;
  appointmentsByStatus: Array<{ status: AppointmentStatus; count: number }>;
  completedJobs: number;
  grossBookingValue: number;
  activeServices: number;
}

export interface WithdrawalRequest {
  id: string;
  providerId: string;
  providerName: string;
  providerEmail: string;
  amount: number;
  payoutPhone: string;
  status: WithdrawalStatus;
  adminNote: string;
  createdAt: string;
  processedAt: string | null;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Exclude<Role, 'admin'>;
  city: string;
  isActive: boolean;
  createdAt: string;
}

export interface AdminAssignedDriver {
  id: string;
  name: string;
  phone: string | null;
  city: string;
  rating: number | null;
  reviewCount: number;
  deliveries: Appointment[];
}

export interface AdminServiceOnlyDriver {
  id: string;
  name: string;
  phone: string | null;
  city: string;
  serviceCount: number;
}

export interface AdminDriverAssignments {
  assignedDrivers: AdminAssignedDriver[];
  serviceOnlyDrivers: AdminServiceOnlyDriver[];
}

export type AdminRecordType = 'incident' | 'expense' | 'complaint' | 'vehicle' | 'vehicle_maintenance' | 'absence' | 'compensation' | 'churn' | 'corrective_action' | 'invoice_payment' | 'rating';

export interface AdminRecord {
  id: string;
  record_type: AdminRecordType;
  title: string;
  data: Record<string, string | number | boolean | null>;
  appointment_id: string | null;
  subject_user_id: string | null;
  subject_user_name: string;
  appointment_reference: string;
  created_at: string;
  updated_at: string;
}
