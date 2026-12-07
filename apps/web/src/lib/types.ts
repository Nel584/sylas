export type Role = 'customer' | 'provider' | 'enterprise' | 'admin';
export type AppointmentStatus = 'pending' | 'confirmed' | 'in_progress' | 'completion_requested' | 'completed' | 'cancelled';
export type WithdrawalStatus = 'pending' | 'paid' | 'rejected';
export type MobileMoneyOperator = 'mtn' | 'moov' | 'celtiis';
export type MobileMoneyPaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type PackageType = 'document' | 'small' | 'medium' | 'large';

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
  providerId: string;
  provider: string;
  customerId: string;
  customer: string;
  customerEmail: string;
  providerEmail: string;
  date: string;
  time: string;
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
