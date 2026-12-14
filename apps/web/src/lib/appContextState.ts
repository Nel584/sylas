import { createContext } from 'react';
import type { Analytics, Appointment, AppointmentStatus, Category, CourierTransport, DeliveryRating, DriverLocation, MobileMoneyPayment, Notification, PackageType, Service, User } from './types';

interface BookingInput {
  service: Service;
  date: string;
  time: string;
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
  packageType: PackageType;
  requestedTransportMode: CourierTransport;
  notes?: string;
}

export type RegistrationInput = {
  email: string;
  password: string;
  role: 'customer' | 'provider' | 'enterprise';
  name?: string;
};

interface ServiceInput {
  category: string;
  title: string;
  description: string;
  city: string;
  price: number;
  price_unit: string;
  duration_minutes: number;
  image_url: string;
}

interface AdminDeliveryInput {
  customer_email: string;
  service_id: string;
  date: string;
  time: string;
  address: string;
  requested_transport_mode: CourierTransport;
  notes?: string;
}

export type CourierDeliveryEvent = 'pickup_arrival' | 'parcel_collected' | 'delivery_departure' | 'destination_arrival';
export type CourierIncidentKind = 'accident' | 'panne' | 'colis_endommage' | 'client_absent' | 'autre';

export interface AppContextValue {
  user: User | null;
  authenticated: boolean;
  initializing: boolean;
  loading: boolean;
  appointments: Appointment[];
  payments: MobileMoneyPayment[];
  services: Service[];
  categories: Category[];
  providerServices: Service[];
  notifications: Notification[];
  analytics: Analytics | null;
  selectedService: Service | null;
  toast: string | null;
  latestDriverLocation: (DriverLocation & { providerId: string; activeAppointmentIds: string[] }) | null;
  login: (input: { email: string; password: string }) => Promise<User>;
  register: (input: RegistrationInput) => Promise<User>;
  logout: () => void;
  updateCurrentUser: (updates: Pick<User, 'name' | 'phone'>) => void;
  updateMyProfile: (updates: Partial<Pick<User, 'name' | 'email' | 'phone' | 'city'>>) => Promise<User>;
  refreshData: () => Promise<void>;
  openBooking: (service: Service) => void;
  closeBooking: () => void;
  bookService: (input: BookingInput) => Promise<Appointment>;
  updateAppointment: (id: string, status: AppointmentStatus, transportMode?: CourierTransport) => Promise<Appointment>;
  recordDeliveryEvent: (id: string, event: CourierDeliveryEvent) => Promise<Appointment>;
  reportDeliveryIncident: (id: string, kind: CourierIncidentKind, description: string) => Promise<void>;
  rateAppointment: (id: string, rating: number, comment: string) => Promise<DeliveryRating>;
  createAdminDelivery: (input: AdminDeliveryInput) => Promise<Appointment>;
  createService: (input: ServiceInput) => Promise<Service>;
  showToast: (message: string) => void;
}

export const AppContext = createContext<AppContextValue | undefined>(undefined);
