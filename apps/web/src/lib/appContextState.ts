import { createContext } from 'react';
import type { Analytics, Appointment, AppointmentStatus, Category, Notification, Service, User } from './types';

interface BookingInput {
  service: Service;
  date: string;
  time: string;
  address: string;
  notes?: string;
}

export type AuthOtpRequestInput = {
  flow: 'register';
  email: string;
  password: string;
  role: 'customer' | 'provider' | 'enterprise';
  name?: string;
  phone: string;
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
  notes?: string;
}

export interface AppContextValue {
  user: User | null;
  authenticated: boolean;
  initializing: boolean;
  loading: boolean;
  appointments: Appointment[];
  services: Service[];
  categories: Category[];
  providerServices: Service[];
  notifications: Notification[];
  analytics: Analytics | null;
  selectedService: Service | null;
  toast: string | null;
  login: (input: { email: string; password: string }) => Promise<User>;
  requestAuthOtp: (input: AuthOtpRequestInput) => Promise<{ requestId: string; phoneHint: string | null }>;
  verifyAuthOtp: (requestId: string, code: string) => Promise<User>;
  logout: () => void;
  refreshData: () => Promise<void>;
  openBooking: (service: Service) => void;
  closeBooking: () => void;
  bookService: (input: BookingInput) => Promise<Appointment>;
  updateAppointment: (id: string, status: AppointmentStatus) => Promise<Appointment>;
  createAdminDelivery: (input: AdminDeliveryInput) => Promise<Appointment>;
  createService: (input: ServiceInput) => Promise<Service>;
  showToast: (message: string) => void;
}

export const AppContext = createContext<AppContextValue | undefined>(undefined);
