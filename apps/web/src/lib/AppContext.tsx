import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { io } from 'socket.io-client';
import type { Analytics, Appointment, AppointmentStatus, Category, CourierTransport, DeliveryRating, DriverLocation, MobileMoneyPayment, Notification, Service, User } from './types';
import { apiRequest, mapAnalytics, mapAppointment, mapCategory, mapMobileMoneyPayment, mapService, mapUser } from './api';
import { AppContext } from './appContextState';
import type { CourierDeliveryEvent, CourierIncidentKind, RegistrationInput } from './appContextState';
import { statusLabel } from './format';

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
  packageType: 'document' | 'small' | 'medium' | 'large';
  requestedTransportMode: CourierTransport;
  notes?: string;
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
  requested_transport_mode: CourierTransport;
  notes?: string;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<MobileMoneyPayment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [providerServices, setProviderServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [latestDriverLocation, setLatestDriverLocation] = useState<(DriverLocation & { providerId: string; activeAppointmentIds: string[] }) | null>(null);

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
    const [appointmentRows, paymentRows] = await Promise.all([
      apiRequest<Array<Record<string, unknown>>>('/appointments'),
      activeUser.role === 'customer' || activeUser.role === 'enterprise'
        ? apiRequest<Array<Record<string, unknown>>>('/payments')
        : Promise.resolve([]),
    ]);
    setAppointments(appointmentRows.map(mapAppointment));
    setPayments(paymentRows.map(mapMobileMoneyPayment));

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
    socket.on('tracking:location', (payload: Record<string, unknown>) => {
      const latitude = Number(payload.latitude);
      const longitude = Number(payload.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !payload.provider_id) return;
      const locationUpdate = {
        providerId: String(payload.provider_id),
        latitude,
        longitude,
        accuracyM: payload.accuracy_m == null ? null : Number(payload.accuracy_m),
        updatedAt: String(payload.updated_at ?? new Date().toISOString()),
        activeAppointmentIds: Array.isArray(payload.active_appointment_ids)
          ? payload.active_appointment_ids.map(String)
          : [],
      };
      setLatestDriverLocation(locationUpdate);
      setAppointments((current) => current.map((item) => item.providerId === locationUpdate.providerId
        ? {
            ...item,
            driverLocation: {
              latitude: locationUpdate.latitude,
              longitude: locationUpdate.longitude,
              accuracyM: locationUpdate.accuracyM,
              updatedAt: locationUpdate.updatedAt,
            },
            routePoints: item.status === 'in_progress'
              ? [...item.routePoints, {
                  latitude: locationUpdate.latitude,
                  longitude: locationUpdate.longitude,
                  accuracyM: locationUpdate.accuracyM,
                  recordedAt: locationUpdate.updatedAt,
                }]
              : item.routePoints,
          }
        : item));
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

  const login = async ({ email, password }: { email: string; password: string }) => {
    const result = await apiRequest<{ token: string; user: Record<string, unknown> }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    const activeUser = await persistSession(result.token, result.user);
    const welcomeMessages: Record<string, string> = {
      customer: `Bon retour, ${activeUser.name.split(' ')[0]} ! Votre espace Particulier vous attend.`,
      provider: `Bonjour ${activeUser.name.split(' ')[0]} ! Prêt à livrer avec Sylas ?`,
      enterprise: `Bienvenue ${activeUser.name.split(' ')[0]} ! Votre espace Entreprise est prêt.`,
      admin: 'Bonjour Sylas ! Bienvenue dans l\'espace Administration.',
    };
    showToast(welcomeMessages[activeUser.role] || `Bon retour sur Sylas, ${activeUser.name.split(' ')[0]} !`);
    return activeUser;
  };

  const register = async (input: RegistrationInput) => {
    const result = await apiRequest<{ token: string; user: Record<string, unknown> }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const activeUser = await persistSession(result.token, result.user);
    const welcomeMessages: Record<string, string> = {
      customer: `Bienvenue ${activeUser.name.split(' ')[0]} ! Votre compte Particulier est créé. Créez votre première livraison.`,
      provider: `Bienvenue ${activeUser.name.split(' ')[0]} ! Votre espace Livreur est prêt. Complétez votre profil pour recevoir des courses.`,
      enterprise: `Bienvenue ${activeUser.name.split(' ')[0]} ! Votre espace Entreprise est créé. Complétez votre profil pour démarrer.`,
      admin: 'Bienvenue Sylas ! Votre accès Administration est activé.',
    };
    showToast(welcomeMessages[activeUser.role] || `Votre compte Sylas est créé. Bienvenue ${activeUser.name.split(' ')[0]} !`);
    return activeUser;
  };

  const logout = () => {
    localStorage.removeItem('homeserve_token');
    localStorage.removeItem('homeserve_user');
    setUser(null);
    setAppointments([]);
    setPayments([]);
    setProviderServices([]);
    setAnalytics(null);
    setNotifications([]);
    showToast('Vous êtes déconnecté.');
  };

  const updateCurrentUser = (updates: Pick<User, 'name' | 'phone'>) => {
    setUser((current) => current ? {
      ...current,
      ...updates,
      avatar: updates.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    } : current);
  };

  const updateMyProfile = async (updates: Partial<Pick<User, 'name' | 'email' | 'phone' | 'city'>>) => {
    const result = await apiRequest<{ user: Record<string, unknown> }>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    const updated = mapUser(result.user);
    localStorage.setItem('homeserve_user', JSON.stringify(updated));
    setUser(updated);
    return updated;
  };

  const bookService = async ({
    service,
    date,
    time,
    pickupContactName,
    pickupContactPhone,
    pickupCity,
    pickupDistrict,
    pickupAddress,
    recipientName,
    recipientPhone,
    destinationCity,
    destinationDistrict,
    destinationAddress,
    packageType,
    requestedTransportMode,
    notes = '',
  }: BookingInput) => {
    const raw = await apiRequest<Record<string, unknown>>('/appointments', {
      method: 'POST',
      body: JSON.stringify({
        service_id: service.id,
        date,
        time,
        pickup_contact_name: pickupContactName,
        pickup_contact_phone: pickupContactPhone,
        pickup_city: pickupCity,
        pickup_district: pickupDistrict,
        pickup_address: pickupAddress,
        recipient_name: recipientName,
        recipient_phone: recipientPhone,
        destination_city: destinationCity,
        destination_district: destinationDistrict,
        destination_address: destinationAddress,
        package_type: packageType,
        requested_transport_mode: requestedTransportMode,
        notes,
      }),
    });
    const appointment = mapAppointment(raw);
    setAppointments((current) => [appointment, ...current]);
    if (raw.payment && typeof raw.payment === 'object' && !Array.isArray(raw.payment)) {
      const payment = mapMobileMoneyPayment(raw.payment as Record<string, unknown>);
      setPayments((current) => [payment, ...current.filter((item) => item.id !== payment.id)]);
    }
    showToast('Votre demande de livraison a été enregistrée.');
    return appointment;
  };

  const updateAppointment = async (id: string, status: AppointmentStatus, transportMode?: CourierTransport) => {
    const raw = await apiRequest<Record<string, unknown>>(`/appointments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(transportMode ? { transport_mode: transportMode } : {}) }),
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

  const recordDeliveryEvent = async (id: string, event: CourierDeliveryEvent): Promise<Appointment> => {
    const raw = await apiRequest<Record<string, unknown>>(`/appointments/${id}/events`, {
      method: 'POST',
      body: JSON.stringify({ event }),
    });
    const updated = mapAppointment(raw);
    setAppointments((current) => current.map((item) => item.id === id ? updated : item));
    showToast('Étape de livraison enregistrée.');
    return updated;
  };

  const reportDeliveryIncident = async (id: string, kind: CourierIncidentKind, description: string) => {
    await apiRequest<Record<string, unknown>>(`/appointments/${id}/incidents`, {
      method: 'POST',
      body: JSON.stringify({ kind, description }),
    });
    showToast('Incident transmis à l’administration.');
  };

  const rateAppointment = async (id: string, rating: number, comment: string): Promise<DeliveryRating> => {
    const raw = await apiRequest<Record<string, unknown>>(`/appointments/${id}/rating`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    });
    const saved: DeliveryRating = {
      id: String(raw.id),
      rating: Number(raw.rating),
      comment: String(raw.comment ?? ''),
      createdAt: String(raw.created_at ?? new Date().toISOString()),
    };
    setAppointments((current) => current.map((item) => item.id === id ? { ...item, customerRating: saved } : item));
    showToast('Merci ! Votre évaluation a bien été enregistrée.');
    return saved;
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
    payments,
    services,
    categories,
    providerServices,
    notifications,
    analytics,
    selectedService,
    toast,
    latestDriverLocation,
    login,
    register,
    logout,
    updateCurrentUser,
    updateMyProfile,
    refreshData,
    openBooking: setSelectedService,
    closeBooking: () => setSelectedService(null),
    bookService,
    updateAppointment,
    recordDeliveryEvent,
    reportDeliveryIncident,
    rateAppointment,
    createAdminDelivery,
    createService,
    showToast,
  }}>{children}</AppContext.Provider>;
}
