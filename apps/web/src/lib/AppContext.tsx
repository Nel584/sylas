import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { io } from 'socket.io-client';
import type { Analytics, Appointment, AppointmentStatus, Category, Notification, Role, Service, User } from './types';
import { apiRequest, mapAnalytics, mapAppointment, mapCategory, mapService, mapUser } from './api';
import { AppContext } from './appContextState';
import { statusLabel } from './format';

interface BookingInput {
  service: Service;
  date: string;
  time: string;
  address: string;
  notes?: string;
}

interface LoginInput {
  email: string;
  password: string;
}

interface RegisterInput extends LoginInput {
  name: string;
  phone?: string;
  role: 'customer' | 'provider' | 'enterprise';
  city: string;
}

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

const demoCredentials: Record<Exclude<Role, 'enterprise'>, { email: string; password: string }> = {
  customer: { email: 'customer@homeserve.local', password: 'Password123!' },
  provider: { email: 'provider@homeserve.local', password: 'Password123!' },
  admin: { email: 'admin@homeserve.local', password: 'Password123!' },
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [providerServices, setProviderServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadMarketplace = useCallback(async () => {
    const [serviceRows, categoryRows] = await Promise.all([
      apiRequest<Array<Record<string, unknown>>>('/services'),
      apiRequest<Array<Record<string, unknown>>>('/services/categories'),
    ]);
    setServices(serviceRows.map(mapService));
    setCategories(categoryRows.map(mapCategory));
  }, []);

  const loadRoleData = useCallback(async (activeUser: User) => {
    const appointmentRows = await apiRequest<Array<Record<string, unknown>>>('/appointments');
    setAppointments(appointmentRows.map(mapAppointment));

    if (activeUser.role === 'provider') {
      const serviceRows = await apiRequest<Array<Record<string, unknown>>>('/services/mine');
      setProviderServices(serviceRows.map(mapService));
    } else {
      setProviderServices([]);
    }

    if (activeUser.role === 'admin') {
      const rawAnalytics = await apiRequest<Record<string, unknown>>('/admin/analytics');
      setAnalytics(mapAnalytics(rawAnalytics));
    } else {
      setAnalytics(null);
    }
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      await loadMarketplace();
      if (user) await loadRoleData(user);
    } finally {
      setLoading(false);
    }
  }, [loadMarketplace, loadRoleData, user]);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        await loadMarketplace();
        const token = localStorage.getItem('homeserve_token');
        if (!token) return;
        const result = await apiRequest<{ user: Record<string, unknown> }>('/auth/me');
        if (!active) return;
        const restoredUser = mapUser(result.user);
        setUser(restoredUser);
        await loadRoleData(restoredUser);
      } catch {
        localStorage.removeItem('homeserve_token');
        localStorage.removeItem('homeserve_user');
        if (active) setUser(null);
      } finally {
        if (active) setInitializing(false);
      }
    };
    void initialize();
    return () => { active = false; };
  }, [loadMarketplace, loadRoleData]);

  useEffect(() => {
    const token = localStorage.getItem('homeserve_token');
    if (!user || !token) return undefined;
    const socket = io({ auth: { token } });
    socket.on('notification', (payload: { appointment?: Record<string, unknown>; type?: string }) => {
      if (payload.appointment) {
        const updated = mapAppointment(payload.appointment);
        setAppointments((current) => {
          const exists = current.some((item) => item.id === updated.id);
          return exists ? current.map((item) => item.id === updated.id ? updated : item) : [updated, ...current];
        });
      }
      setNotifications((current) => [{
        id: `${Date.now()}`,
        title: payload.type === 'booking_created' ? 'Nouvelle demande de livraison' : 'Livraison mise à jour',
        message: 'Votre espace Sylas a reçu une nouvelle activité.',
        time: 'À l’instant',
        read: false,
      }, ...current]);
    });
    return () => { socket.disconnect(); };
  }, [user]);

  const persistSession = async (token: string, rawUser: Record<string, unknown>) => {
    const normalized = mapUser(rawUser);
    localStorage.setItem('homeserve_token', token);
    localStorage.setItem('homeserve_user', JSON.stringify(normalized));
    setUser(normalized);
    await loadRoleData(normalized);
    return normalized;
  };

  const login = async ({ email, password }: LoginInput) => {
    const result = await apiRequest<{ token: string; user: Record<string, unknown> }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: email, password }),
    });
    const activeUser = await persistSession(result.token, result.user);
    showToast('Bon retour sur Sylas.');
    return activeUser;
  };

  const register = async ({ email, password, name, phone, role, city }: RegisterInput) => {
    const result = await apiRequest<{ token: string; user: Record<string, unknown> }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name, phone: phone || undefined, role, city }),
    });
    const activeUser = await persistSession(result.token, result.user);
    showToast('Votre compte Sylas est prêt.');
    return activeUser;
  };

  const loginDemo = (role: Exclude<Role, 'enterprise'>) => login(demoCredentials[role]);

  const logout = () => {
    localStorage.removeItem('homeserve_token');
    localStorage.removeItem('homeserve_user');
    setUser(null);
    setAppointments([]);
    setProviderServices([]);
    setAnalytics(null);
    setNotifications([]);
    showToast('Vous êtes déconnecté.');
  };

  const bookService = async ({ service, date, time, address, notes = '' }: BookingInput) => {
    const raw = await apiRequest<Record<string, unknown>>('/appointments', {
      method: 'POST',
      body: JSON.stringify({ service_id: service.id, date, time, address, notes }),
    });
    const appointment = mapAppointment(raw);
    setAppointments((current) => [appointment, ...current]);
    setSelectedService(null);
    showToast('Votre demande a été envoyée au livreur.');
    return appointment;
  };

  const updateAppointment = async (id: string, status: AppointmentStatus) => {
    const raw = await apiRequest<Record<string, unknown>>(`/appointments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    const updated = mapAppointment(raw);
    setAppointments((current) => current.map((item) => item.id === id ? updated : item));
    if (user?.role === 'admin') {
      const rawAnalytics = await apiRequest<Record<string, unknown>>('/admin/analytics');
      setAnalytics(mapAnalytics(rawAnalytics));
    }
    showToast(`Le statut de la livraison est maintenant : ${statusLabel(status).toLocaleLowerCase()}.`);
    return updated;
  };

  const createAdminDelivery = async (input: AdminDeliveryInput) => {
    const raw = await apiRequest<Record<string, unknown>>('/admin/appointments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const created = mapAppointment(raw);
    setAppointments((current) => [created, ...current]);
    setAnalytics((current) => current ? {
      ...current,
      appointmentsByStatus: current.appointmentsByStatus.some((item) => item.status === created.status)
        ? current.appointmentsByStatus.map((item) => item.status === created.status ? { ...item, count: item.count + 1 } : item)
        : [...current.appointmentsByStatus, { status: created.status, count: 1 }],
    } : current);
    showToast('La demande de livraison a été créée.');
    return created;
  };

  const createService = async (input: ServiceInput) => {
    const raw = await apiRequest<Record<string, unknown>>('/services', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const created = mapService(raw);
    setServices((current) => [created, ...current]);
    setProviderServices((current) => [created, ...current]);
    showToast('Votre service a été publié.');
    return created;
  };

  return <AppContext.Provider value={{
    user,
    authenticated: Boolean(user && localStorage.getItem('homeserve_token')),
    initializing,
    loading,
    appointments,
    services,
    categories,
    providerServices,
    notifications,
    analytics,
    selectedService,
    toast,
    login,
    register,
    loginDemo,
    logout,
    refreshData,
    openBooking: setSelectedService,
    closeBooking: () => setSelectedService(null),
    bookService,
    updateAppointment,
    createAdminDelivery,
    createService,
    showToast,
  }}>{children}</AppContext.Provider>;
}
