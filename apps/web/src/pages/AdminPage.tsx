import {
  Activity, ArrowRight, BarChart3, Building2, CalendarDays, Check, CircleDollarSign,
  Clock3, Download, FilePlus2, FileText, MapPin, PackageCheck, Plus, RefreshCw,
  Search, ShieldCheck, Truck, UsersRound, WalletCards, XCircle, Ban, CheckCircle2, Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import BrandName from '../components/BrandName';
import StatusBadge from '../components/StatusBadge';
import { apiRequest, mapAdminDriverAssignments, mapAdminUser, mapWithdrawalRequest } from '../lib/api';
import { useApp } from '../lib/useApp';
import { formatAddress, money, packageTypeLabel, prettyDate } from '../lib/format';
import type { AdminDriverAssignments, AdminUser, Appointment, AppointmentStatus, WithdrawalRequest, WithdrawalStatus } from '../lib/types';

type AdminView = 'dashboard' | 'profile' | 'deliveries' | 'deliveryNew' | 'drivers' | 'tracking' | 'payments' | 'analytics' | 'users';

const viewCopy: Record<AdminView, { title: string; subtitle: ReactNode }> = {
  dashboard: { title: 'Tableau de bord', subtitle: <>Suivez l’activité réelle de vos livraisons <BrandName />.</> },
  profile: { title: 'Profil entreprise', subtitle: 'Consultez les informations du compte administrateur connecté.' },
  deliveries: { title: 'Gestion des livraisons', subtitle: 'Recherchez et gérez les demandes enregistrées sur la plateforme.' },
  deliveryNew: { title: 'Création de livraison', subtitle: 'Créez une demande pour un client déjà inscrit et choisissez un service disponible.' },
  drivers: { title: 'Livreurs affectés', subtitle: 'Consultez les affectations réelles et les livraisons associées.' },
  tracking: { title: 'Suivi des livraisons', subtitle: 'Consultez les étapes de traitement déclarées pour chaque demande.' },
  payments: { title: 'Paiements et factures', subtitle: 'Consultez les montants des prestations selon leur statut.' },
  analytics: { title: 'Statistiques et rapports', subtitle: 'Analysez l’activité enregistrée et exportez les réservations.' },
  users: { title: 'Gestion des comptes', subtitle: 'Consultez les comptes particuliers, livreurs et entreprises, puis désactivez ou réactivez leur accès.' },
};

const statusNames: Record<AppointmentStatus, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  in_progress: 'En cours',
  completion_requested: 'À confirmer',
  completed: 'Livrée',
  cancelled: 'Annulée',
};

const activeStatuses: AppointmentStatus[] = ['confirmed', 'in_progress', 'completion_requested'];
const accountRoleNames: Record<AdminUser['role'], string> = {
  provider: 'Livreur / marchand',
  customer: 'Particulier',
  enterprise: 'Entreprise',
};
const withdrawalStatusNames: Record<WithdrawalStatus, string> = {
  pending: 'En attente',
  paid: 'Versé manuellement',
  rejected: 'Refusé',
};

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function tomorrowDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return localDateKey(date);
}

export default function AdminPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    user, analytics, appointments, services, loading, refreshData, updateAppointment, createAdminDelivery,
  } = useApp();
  const [updating, setUpdating] = useState<string | null>(null);
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersReloadKey, setUsersReloadKey] = useState(0);
  const [driverAssignments, setDriverAssignments] = useState<AdminDriverAssignments | null>(null);
  const [driversLoading, setDriversLoading] = useState(false);
  const [driversError, setDriversError] = useState('');
  const [driversReloadKey, setDriversReloadKey] = useState(0);
  const [driverSearch, setDriverSearch] = useState('');
  const [driverStatusFilter, setDriverStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [updatingUser, setUpdatingUser] = useState<string | null>(null);
  const [userToToggle, setUserToToggle] = useState<AdminUser | null>(null);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [confirmDeleteAllUsers, setConfirmDeleteAllUsers] = useState(false);
  const [usersNotice, setUsersNotice] = useState('');
  const [withdrawalRows, setWithdrawalRows] = useState<WithdrawalRequest[]>([]);
  const [withdrawalsLoading, setWithdrawalsLoading] = useState(false);
  const [updatingWithdrawal, setUpdatingWithdrawal] = useState<string | null>(null);
  const [deliveryForm, setDeliveryForm] = useState({
    customer_email: '',
    service_id: '',
    date: tomorrowDate(),
    time: '09:00',
    address: '',
    notes: '',
  });

  const lastSegment = pathname.split('/').filter(Boolean).pop() ?? 'admin';
  const view: AdminView = lastSegment === 'admin' ? 'dashboard'
    : lastSegment === 'new' ? 'deliveryNew'
      : lastSegment in viewCopy ? lastSegment as AdminView : 'dashboard';
  const copy = viewCopy[view];

  useEffect(() => {
    if (view !== 'users') return undefined;
    let active = true;
    const loadUsers = async () => {
      setUsersLoading(true);
      setError('');
      try {
        const rows = await apiRequest<Array<Record<string, unknown>>>('/admin/users');
        if (active) setAdminUsers(rows.map(mapAdminUser));
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Impossible de charger les comptes.');
      } finally {
        if (active) setUsersLoading(false);
      }
    };
    void loadUsers();
    return () => { active = false; };
  }, [view, usersReloadKey]);

  useEffect(() => {
    if (view !== 'drivers') return undefined;
    let active = true;
    const loadDriverAssignments = async () => {
      setDriversLoading(true);
      setDriversError('');
      try {
        const response = await apiRequest<Record<string, unknown>>('/admin/drivers');
        const assignments = mapAdminDriverAssignments(response);
        if (active) setDriverAssignments(assignments);
      } catch (reason) {
        if (active) setDriversError(reason instanceof Error ? reason.message : 'Impossible de charger les affectations des livreurs.');
      } finally {
        if (active) setDriversLoading(false);
      }
    };
    void loadDriverAssignments();
    return () => { active = false; };
  }, [view, driversReloadKey]);

  useEffect(() => {
    if (view !== 'payments') return undefined;
    let active = true;
    const loadWithdrawals = async () => {
      setWithdrawalsLoading(true);
      try {
        const rows = await apiRequest<Array<Record<string, unknown>>>('/withdrawals');
        if (active) setWithdrawalRows(rows.map(mapWithdrawalRequest));
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Impossible de charger les demandes de retrait.');
      } finally {
        if (active) setWithdrawalsLoading(false);
      }
    };
    void loadWithdrawals();
    return () => { active = false; };
  }, [view]);

  const counts = useMemo(
    () => Object.fromEntries((analytics?.users ?? []).map((item) => [item.role, item.count])),
    [analytics],
  );
  const statusCounts = useMemo(() => {
    const values = Object.fromEntries((analytics?.appointmentsByStatus ?? []).map((item) => [item.status, item.count]));
    if (Object.keys(values).length) return values as Partial<Record<AppointmentStatus, number>>;
    return appointments.reduce<Partial<Record<AppointmentStatus, number>>>((result, item) => {
      result[item.status] = (result[item.status] ?? 0) + 1;
      return result;
    }, {});
  }, [analytics, appointments]);
  const totalDeliveries = Object.values(statusCounts).reduce((sum, count) => sum + Number(count ?? 0), 0);
  const completedCount = Number(statusCounts.completed ?? 0);
  const activeCount = activeStatuses.reduce((sum, status) => sum + Number(statusCounts[status] ?? 0), 0);
  const cancelledCount = Number(statusCounts.cancelled ?? 0);
  const completedJobs = appointments.filter((item) => item.status === 'completed');
  const bookedValue = appointments.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const completedValue = analytics?.grossBookingValue ?? completedJobs.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const unsettledValue = appointments
    .filter((item) => ['pending', 'confirmed', 'in_progress', 'completion_requested'].includes(item.status))
    .reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const filteredAppointments = appointments.filter((item) => {
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch = !query || `${item.id} ${item.serviceTitle} ${item.customer} ${item.provider} ${item.address}`.toLocaleLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });

  const dailyActivity = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - index));
      const dateKey = localDateKey(date);
      const rows = appointments.filter((item) => item.date === dateKey);
      return {
        dateKey,
        label: date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', ''),
        total: rows.length,
        completed: rows.filter((item) => item.status === 'completed').length,
      };
    });
  }, [appointments]);
  const maxDailyActivity = Math.max(1, ...dailyActivity.map((item) => item.total));

  const dashboardDrivers = useMemo(() => {
    const rows = new Map<string, {
      id: string;
      name: string;
      city: string;
      serviceCount: number;
      jobs: Appointment[];
    }>();
    for (const service of services) {
      const current = rows.get(service.providerId) ?? {
        id: service.providerId,
        name: service.provider,
        city: service.city,
        serviceCount: 0,
        jobs: [],
      };
      current.serviceCount += 1;
      rows.set(service.providerId, current);
    }
    for (const job of appointments) {
      const current = rows.get(job.providerId) ?? {
        id: job.providerId,
        name: job.provider,
        city: '',
        serviceCount: 0,
        jobs: [],
      };
      current.jobs.push(job);
      rows.set(job.providerId, current);
    }
    return [...rows.values()].sort((a, b) => b.jobs.length - a.jobs.length || a.name.localeCompare(b.name));
  }, [appointments, services]);

  const matchingAssignedDrivers = useMemo(() => {
    const query = driverSearch.trim().toLocaleLowerCase();
    return (driverAssignments?.assignedDrivers ?? [])
      .filter((driver) => !query || `${driver.name} ${driver.phone ?? ''} ${driver.city}`.toLocaleLowerCase().includes(query))
      .map((driver) => ({
        ...driver,
        visibleDeliveries: driver.deliveries.filter((delivery) => driverStatusFilter === 'all' || delivery.status === driverStatusFilter),
      }))
      .filter((driver) => driver.visibleDeliveries.length > 0);
  }, [driverAssignments, driverSearch, driverStatusFilter]);
  const matchingServiceOnlyDrivers = useMemo(() => {
    const query = driverSearch.trim().toLocaleLowerCase();
    return (driverAssignments?.serviceOnlyDrivers ?? [])
      .filter((driver) => !query || `${driver.name} ${driver.phone ?? ''} ${driver.city}`.toLocaleLowerCase().includes(query));
  }, [driverAssignments, driverSearch]);

  if (!user) return null;

  const changeDeliveryStatus = async (id: string, status: AppointmentStatus) => {
    setUpdating(id);
    setError('');
    try {
      await updateAppointment(id, status);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Le statut de la livraison n’a pas pu être modifié.');
    } finally {
      setUpdating(null);
    }
  };

  const refresh = async () => {
    setError('');
    try {
      await refreshData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’actualiser les données.');
    }
  };

  const submitDelivery = async (event: FormEvent) => {
    event.preventDefault();
    setSavingDelivery(true);
    setError('');
    try {
      await createAdminDelivery(deliveryForm);
      navigate('/app/admin/deliveries');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La création de la livraison a échoué.');
    } finally {
      setSavingDelivery(false);
    }
  };

  const confirmUserStatus = async () => {
    if (!userToToggle) return;
    const selectedUser = userToToggle;
    setUpdatingUser(selectedUser.id);
    setError('');
    try {
      const updated = await apiRequest<Record<string, unknown>>(`/admin/users/${selectedUser.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !selectedUser.isActive }),
      });
      const mapped = mapAdminUser(updated);
      setAdminUsers((current) => current.map((item) => item.id === mapped.id ? mapped : item));
      setUserToToggle(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La modification du compte a échoué.');
    } finally {
      setUpdatingUser(null);
    }
  };

  const deleteUser = async () => {
    if (!userToDelete) return;
    const selectedUser = userToDelete;
    setUpdatingUser(selectedUser.id);
    setError('');
    setUsersNotice('');
    try {
      await apiRequest<void>(`/admin/users/${selectedUser.id}`, { method: 'DELETE' });
      setAdminUsers((current) => current.filter((item) => item.id !== selectedUser.id));
      setUserToDelete(null);
      setUsersReloadKey((key) => key + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La suppression définitive du compte a échoué.');
    } finally {
      setUpdatingUser(null);
    }
  };

  const deleteAllUsers = async () => {
    setUpdatingUser('all');
    setError('');
    setUsersNotice('');
    try {
      const { deleted_count: deletedCount } = await apiRequest<{ deleted_count: number }>('/admin/users/delete-all', { method: 'DELETE' });
      setAdminUsers([]);
      setConfirmDeleteAllUsers(false);
      setUsersNotice(deletedCount
        ? `${deletedCount} compte${deletedCount > 1 ? 's' : ''} non administrateur${deletedCount > 1 ? 's' : ''} supprimé${deletedCount > 1 ? 's' : ''}.`
        : 'Aucun compte non administrateur à supprimer.');
      setUsersReloadKey((key) => key + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La suppression des comptes a échoué.');
    } finally {
      setUpdatingUser(null);
    }
  };

  const reviewWithdrawal = async (item: WithdrawalRequest, status: Exclude<WithdrawalStatus, 'pending'>) => {
    setUpdatingWithdrawal(item.id);
    setError('');
    try {
      const updated = await apiRequest<Record<string, unknown>>(`/withdrawals/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const mapped = mapWithdrawalRequest(updated);
      setWithdrawalRows((current) => current.map((row) => row.id === mapped.id ? mapped : row));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Le traitement de la demande a échoué.');
    } finally {
      setUpdatingWithdrawal(null);
    }
  };

  const exportReport = () => {
    const rows = [
      ['ID', 'Service', 'Client', 'Livreur', 'Date', 'Heure', 'Statut', 'Montant FCFA'],
      ...appointments.map((item) => [item.id, item.serviceTitle, item.customer, item.provider, item.date, item.time, statusNames[item.status], item.amount == null ? 'À confirmer' : String(item.amount)]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(';')).join('\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `sylas-livraisons-${localDateKey(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`dashboard-page admin-page admin-view-${view}`}>
      {view === 'dashboard'
        ? <section className="admin-welcome"><div><span className="eyebrow">Espace administrateur <BrandName /></span><h1>Bonjour, {user.name} !</h1><p>{copy.subtitle}</p></div><Link className="button primary" to="/app/admin/deliveries/new"><Plus size={17} /> Créer une livraison</Link></section>
        : <section className="admin-page-hero"><div><span className="eyebrow">Espace administrateur <BrandName /></span><h1>{copy.title}</h1><p>{copy.subtitle}</p></div><img src="/images/sylas-home-courier.png" alt="" /></section>}

      {error && <div className="auth-error" role="alert">{error}</div>}

      {view === 'dashboard' && <>
        <div className="admin-metric-grid">
          <AdminMetric icon={Truck} label="Livraisons totales" value={totalDeliveries} detail={`${services.length} services actuellement publiés`} />
          <AdminMetric icon={Check} label="Livraisons réussies" value={completedCount} detail={totalDeliveries ? `${Math.round(completedCount / totalDeliveries * 100)} % du total` : 'Aucune livraison enregistrée'} tone="success" />
          <AdminMetric icon={Clock3} label="En cours" value={activeCount} detail="Confirmées ou en livraison" tone="warning" />
          <AdminMetric icon={XCircle} label="Annulées" value={cancelledCount} detail="Demandes annulées" tone="danger" />
        </div>

        <div className="admin-dashboard-grid">
          <section className="panel admin-panel">
            <AdminPanelTitle icon={Activity} title="Activité des livraisons" action="/app/admin/analytics" actionLabel="Voir les rapports" />
            <div className="admin-chart-legend"><span><i /> Toutes les livraisons</span><span><i /> Terminées</span></div>
            <div className="admin-activity-chart" role="img" aria-label="Activité des livraisons des sept derniers jours">
              {dailyActivity.map((day) => <div key={day.dateKey} title={`${day.dateKey} : ${day.total} demandes, ${day.completed} terminées`}>
                <span className="admin-activity-bar"><i style={{ height: `${Math.max(4, day.total / maxDailyActivity * 100)}%` }} /><b style={{ height: `${Math.max(3, day.completed / maxDailyActivity * 100)}%` }} /></span>
                <small>{day.label}</small>
              </div>)}
            </div>
            <p className="admin-chart-caption">Demandes visibles dans l’historique chargé · 7 derniers jours</p>
          </section>

          <section className="panel admin-panel admin-status-panel">
            <AdminPanelTitle icon={BarChart3} title="Répartition par statut" action="/app/admin/deliveries" actionLabel="Voir les livraisons" />
            {Object.entries(statusNames).map(([status, label]) => {
              const count = Number(statusCounts[status as AppointmentStatus] ?? 0);
              return <div className="admin-status-row" key={status}><span>{label}</span><div><i style={{ width: `${totalDeliveries ? Math.max(count ? 3 : 0, count / totalDeliveries * 100) : 0}%` }} /></div><strong>{count}</strong></div>;
            })}
          </section>
        </div>

        <div className="admin-dashboard-grid">
          <section className="panel admin-panel">
            <AdminPanelTitle icon={UsersRound} title="Livreurs associés aux services" action="/app/admin/drivers" actionLabel="Voir les livreurs" />
            {dashboardDrivers.length ? <div className="admin-driver-list">{dashboardDrivers.slice(0, 4).map((driver) => <div key={driver.id}><span className="admin-driver-avatar">{driver.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><div><strong>{driver.name}</strong><small>{driver.city || 'Zone non renseignée'} · {driver.jobs.length} livraison(s)</small></div><b>{driver.serviceCount} service(s)</b></div>)}</div> : <AdminEmpty text="Aucun livreur n’est associé à une livraison ou à un service actif." />}
          </section>
          <section className="panel admin-panel">
            <AdminPanelTitle icon={CircleDollarSign} title="Valeur des prestations" action="/app/admin/payments" actionLabel="Consulter le détail" />
            <div className="admin-revenue-total">{money(completedValue)}</div>
            <p className="admin-muted">Montant des prestations terminées · {completedCount} livraison(s)</p>
            <div className="admin-revenue-secondary"><span>Montant de toutes les demandes chargées</span><strong>{money(bookedValue)}</strong></div>
            <p className="admin-data-note">Ces montants sont ceux des réservations; aucun paiement réel n’est enregistré par la plateforme.</p>
          </section>
        </div>

        <section className="panel admin-panel">
          <AdminPanelTitle icon={PackageCheck} title="Dernières livraisons" action="/app/admin/deliveries" actionLabel="Tout voir" />
          <DeliveriesTable jobs={appointments.slice(0, 5)} onStatusChange={changeDeliveryStatus} updating={updating} />
        </section>

        <section className="admin-quick-actions">
          <AdminQuickAction icon={FilePlus2} label="Créer une livraison" to="/app/admin/deliveries/new" />
          <AdminQuickAction icon={MapPin} label="Suivre les livraisons" to="/app/admin/tracking" />
          <AdminQuickAction icon={WalletCards} label="Paiements et factures" to="/app/admin/payments" />
          <AdminQuickAction icon={BarChart3} label="Statistiques et rapports" to="/app/admin/analytics" />
        </section>
      </>}

      {view === 'profile' && <div className="admin-profile-grid">
        <section className="panel admin-panel">
          <AdminPanelTitle icon={Building2} title="Informations du compte" />
          <div className="admin-profile-card"><span className="admin-profile-avatar">{user.avatar}</span><div><h2>{user.name}</h2><span className="admin-verified"><ShieldCheck size={15} /> Accès administrateur</span></div></div>
          <AdminInfoRow label="Nom du compte" value={user.name} />
          <AdminInfoRow label="Adresse e-mail" value={user.email} />
          <AdminInfoRow label="Ville" value={user.city || 'Non renseignée'} />
          <AdminInfoRow label="Statut du compte" value={user.isActive ? 'Actif' : 'Désactivé'} />
        </section>
        <section className="panel admin-panel">
          <AdminPanelTitle icon={ShieldCheck} title="Périmètre d’administration" />
          <p className="admin-profile-description">Ce compte permet de consulter les livraisons de la plateforme, de valider les demandes en attente, d’annuler les demandes éligibles et de confirmer les livraisons terminées.</p>
          <p className="admin-data-note">Les coordonnées commerciales et le profil d’une entreprise ne sont pas encore enregistrés séparément du compte administrateur.</p>
          <Link className="button secondary" to="/app/admin/analytics">Consulter les statistiques <ArrowRight size={16} /></Link>
        </section>
      </div>}

      {view === 'deliveries' && <section className="panel admin-panel">
        <AdminPanelTitle icon={PackageCheck} title="Toutes les livraisons" action="/app/admin/deliveries/new" actionLabel="Créer une livraison" />
        <div className="admin-toolbar">
          <label className="admin-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher une livraison, un client…" /></label>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'all' | AppointmentStatus)} aria-label="Filtrer par statut">
            <option value="all">Tous les statuts</option>
            {Object.entries(statusNames).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
          </select>
          <button className="button secondary small" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15} /> Actualiser</button>
        </div>
        <DeliveriesTable jobs={filteredAppointments} onStatusChange={changeDeliveryStatus} updating={updating} />
      </section>}

      {view === 'deliveryNew' && <div className="admin-create-grid">
        <form className="panel admin-panel admin-delivery-form" onSubmit={(event) => void submitDelivery(event)}>
          <AdminPanelTitle icon={FilePlus2} title="Nouvelle demande de livraison" />
          <p className="admin-muted">La commande sera créée pour un client déjà inscrit. Le livreur et le prix seront repris du service choisi.</p>
          <label>Adresse e-mail du client<input type="email" required maxLength={254} value={deliveryForm.customer_email} onChange={(event) => setDeliveryForm({ ...deliveryForm, customer_email: event.target.value })} placeholder="client@exemple.com" /></label>
          <label>Service à réserver<select required value={deliveryForm.service_id} onChange={(event) => setDeliveryForm({ ...deliveryForm, service_id: event.target.value })}><option value="">Sélectionner un service</option>{services.map((service) => <option key={service.id} value={service.id}>{service.title} · {service.provider} · {money(service.price)}</option>)}</select></label>
          <div className="admin-form-row"><label>Date<input type="date" required min={tomorrowDate()} value={deliveryForm.date} onChange={(event) => setDeliveryForm({ ...deliveryForm, date: event.target.value })} /></label><label>Heure<input type="time" required value={deliveryForm.time} onChange={(event) => setDeliveryForm({ ...deliveryForm, time: event.target.value })} /></label></div>
          <label>Adresse de livraison<textarea required minLength={8} maxLength={500} rows={3} value={deliveryForm.address} onChange={(event) => setDeliveryForm({ ...deliveryForm, address: event.target.value })} placeholder="Quartier, rue et repères utiles" /></label>
          <label>Instructions complémentaires<textarea maxLength={1000} rows={2} value={deliveryForm.notes} onChange={(event) => setDeliveryForm({ ...deliveryForm, notes: event.target.value })} placeholder="Facultatif" /></label>
          <button className="button primary" type="submit" disabled={savingDelivery || !services.length}>{savingDelivery ? 'Création…' : 'Créer la livraison'} <ArrowRight size={17} /></button>
          {!services.length && <AdminEmpty text="Aucun service actif n’est disponible pour créer une demande." />}
        </form>
        <aside className="panel admin-panel admin-summary-card">
          <AdminPanelTitle icon={FileText} title="Récapitulatif" />
          {deliveryForm.service_id ? (() => {
            const service = services.find((item) => item.id === deliveryForm.service_id);
            return service ? <><div className="admin-summary-line"><span>Service</span><strong>{service.title}</strong></div><div className="admin-summary-line"><span>Livreur associé</span><strong>{service.provider}</strong></div><div className="admin-summary-line"><span>Ville du service</span><strong>{service.city}</strong></div><div className="admin-summary-total"><span>Montant estimé</span><strong>{money(service.price)}</strong></div></> : null;
          })() : <AdminEmpty text="Choisissez un service pour afficher son livreur et son montant." />}
          <p className="admin-data-note">L’adresse e-mail doit appartenir à un compte client actif. La demande restera en attente de confirmation du livreur.</p>
        </aside>
      </div>}

      {view === 'drivers' && <section className="panel admin-panel">
        <AdminPanelTitle icon={UsersRound} title="Livreurs associés à des livraisons" action="/app/admin/deliveries" actionLabel="Voir les livraisons" />
        <div className="admin-toolbar">
          <label className="admin-search"><Search size={17} /><input value={driverSearch} onChange={(event) => setDriverSearch(event.target.value)} placeholder="Rechercher un livreur, téléphone ou ville…" /></label>
          <select aria-label="Filtrer les livraisons par statut" value={driverStatusFilter} onChange={(event) => setDriverStatusFilter(event.target.value as 'all' | AppointmentStatus)}>
            <option value="all">Tous les statuts</option>
            {Object.entries(statusNames).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
          </select>
          <button className="button secondary small" onClick={() => setDriversReloadKey((key) => key + 1)} disabled={driversLoading}><RefreshCw size={15} /> Actualiser</button>
        </div>
        {driversLoading ? <AdminEmpty text="Chargement des affectations enregistrées…" />
          : driversError ? <div className="admin-driver-error" role="alert"><p>{driversError}</p><button className="button secondary small" onClick={() => setDriversReloadKey((key) => key + 1)}>Réessayer</button></div>
            : driverAssignments ? <>
              <div className="admin-driver-assignment-list">
                {matchingAssignedDrivers.length ? matchingAssignedDrivers.map((driver) => (
                  <article className="admin-assigned-driver" key={driver.id}>
                    <div className="admin-assigned-driver-heading">
                      <div className="admin-assigned-driver-profile">
                        <strong>{driver.name}</strong>
                        <span>{driver.phone ? <a href={`tel:${driver.phone}`}>{driver.phone}</a> : 'Téléphone non renseigné'}</span>
                        <span>{driver.city || 'Zone non renseignée'}</span>
                      </div>
                      <div className="admin-assigned-driver-count"><strong>{driver.deliveries.length}</strong><span>livraison(s) affectée(s)</span></div>
                      <div className="admin-assigned-driver-count"><strong>{driver.deliveries.filter((delivery) => delivery.status === 'in_progress').length}</strong><span>en cours</span></div>
                    </div>
                    <div className="admin-assigned-deliveries">
                      {driver.visibleDeliveries.map((delivery) => (
                        <div className="admin-assigned-delivery" key={delivery.id}>
                          <div><strong>Réf. {delivery.id}</strong><small>{prettyDate(delivery.date)} · {delivery.time}</small></div>
                          <div><span>Destination</span><strong>{formatAddress(delivery.destinationAddress, delivery.destinationDistrict, delivery.destinationCity) || delivery.address || 'Non renseignée'}</strong></div>
                          <StatusBadge status={delivery.status} />
                        </div>
                      ))}
                    </div>
                  </article>
                )) : <AdminEmpty text={driverAssignments.assignedDrivers.length ? 'Aucune livraison ne correspond à la recherche et au statut choisis.' : 'Aucune livraison n’est encore affectée à un livreur. Les livreurs ayant publié un service figurent séparément ci-dessous.'} />}
              </div>
              <section className="admin-service-only-section">
                <AdminPanelTitle icon={Truck} title="Livreurs avec services publiés, sans livraison affectée" />
                {matchingServiceOnlyDrivers.length ? <div className="admin-service-only-list">
                  {matchingServiceOnlyDrivers.map((driver) => (
                    <div key={driver.id}>
                      <strong>{driver.name}</strong>
                      <span>{driver.phone || 'Téléphone non renseigné'}</span>
                      <span>{driver.city || 'Zone non renseignée'}</span>
                      <span>{driver.serviceCount} service(s) actif(s)</span>
                    </div>
                  ))}
                </div> : <AdminEmpty text={driverAssignments.serviceOnlyDrivers.length ? 'Aucun livreur sans affectation ne correspond à la recherche.' : 'Aucun livreur avec service publié sans livraison affectée.'} />}
              </section>
            </> : <AdminEmpty text="Chargement des affectations enregistrées…" />}
        <p className="admin-data-note">Les affectations proviennent de la relation enregistrée sur chaque demande. Les téléphones et villes ne s’affichent que s’ils sont renseignés dans le profil; aucune disponibilité ni position GPS n’est simulée.</p>
      </section>}

      {view === 'tracking' && <div className="admin-tracking-layout">
        <section className="panel admin-panel">
          <AdminPanelTitle icon={MapPin} title="Suivi d’avancement" />
          <p className="admin-data-note">Le suivi temps réel GPS n’est pas disponible. Les étapes ci-dessous reflètent le statut déclaré pour chaque réservation.</p>
          {appointments.length ? <div className="admin-tracking-list">{appointments.slice(0, 12).map((job) => <TrackingCard key={job.id} job={job} />)}</div> : <AdminEmpty text="Aucune livraison à suivre pour le moment." />}
        </section>
        <section className="panel admin-panel admin-location-panel"><MapPin size={28} /><strong>Suivi par adresse</strong><p>Les adresses de destination sont disponibles dans la gestion des livraisons. Aucune carte ni position du livreur n’est connectée actuellement.</p><Link className="text-link" to="/app/admin/deliveries">Ouvrir les livraisons <ArrowRight size={15} /></Link></section>
      </div>}

      {view === 'payments' && <>
        <div className="admin-metric-grid admin-finance-metrics">
          <AdminMetric icon={CircleDollarSign} label="Prestations terminées" value={money(completedValue)} detail={`${completedCount} livraisons terminées`} tone="success" />
          <AdminMetric icon={Clock3} label="Prestations non terminées" value={money(unsettledValue)} detail="Demandes en attente ou actives" tone="warning" />
          <AdminMetric icon={WalletCards} label="Montants chargés" value={money(bookedValue)} detail={`${appointments.length} réservations chargées`} />
          <AdminMetric icon={FileText} label="Factures émises" value="Non suivi" detail="Aucune facture enregistrée" tone="muted" />
        </div>
        <section className="panel admin-panel">
          <AdminPanelTitle icon={WalletCards} title="Historique des montants de réservation" />
          <div className="admin-finance-warning"><ShieldCheck size={19} /><p>Cette plateforme ne traite pas encore les paiements et ne génère pas de factures. Les montants ci-dessous sont les prix des prestations, pas des encaissements ou des soldes.</p></div>
          <DeliveriesTable jobs={appointments.filter((item) => item.status === 'completed' || item.status === 'completion_requested')} onStatusChange={changeDeliveryStatus} updating={updating} finance />
        </section>
        <section className="panel admin-panel">
          <AdminPanelTitle icon={WalletCards} title="Demandes de retrait des livreurs" />
          <p className="admin-data-note">Les versements sont manuels. Ne confirmez un retrait qu’après avoir effectué le transfert Mobile Money.</p>
          {withdrawalsLoading ? <AdminEmpty text="Chargement des demandes de retrait…" /> : withdrawalRows.length ? <div className="table-wrap"><table className="admin-table"><thead><tr><th>Livreur</th><th>Numéro Mobile Money</th><th>Montant</th><th>Date</th><th>Statut</th><th>Action</th></tr></thead><tbody>
            {withdrawalRows.map((item) => <tr key={item.id}><td><strong>{item.providerName}</strong><small>{item.providerEmail}</small></td><td>{item.payoutPhone}</td><td>{money(item.amount)}</td><td>{prettyDate(item.createdAt.slice(0, 10))}</td><td>{withdrawalStatusNames[item.status]}</td><td>{item.status === 'pending' ? <div className="admin-withdrawal-actions"><button className="admin-cancel-button" disabled={updatingWithdrawal === item.id} onClick={() => void reviewWithdrawal(item, 'paid')}><CheckCircle2 size={14} /> Confirmer le versement</button><button className="admin-cancel-button danger" disabled={updatingWithdrawal === item.id} onClick={() => void reviewWithdrawal(item, 'rejected')}><XCircle size={14} /> Refuser</button></div> : item.adminNote || '—'}</td></tr>)}
          </tbody></table></div> : <AdminEmpty text="Aucune demande de retrait pour le moment." />}
        </section>
      </>}

      {view === 'analytics' && <>
        <div className="admin-metric-grid">
          <AdminMetric icon={Truck} label="Livraisons totales" value={totalDeliveries} detail="Tous statuts confondus" />
          <AdminMetric icon={Check} label="Taux de réussite" value={`${totalDeliveries ? Math.round(completedCount / totalDeliveries * 100) : 0} %`} detail={`${completedCount} livraisons terminées`} tone="success" />
          <AdminMetric icon={UsersRound} label="Livreurs" value={counts.provider ?? 0} detail={`${counts.customer ?? 0} comptes clients`} />
          <AdminMetric icon={CircleDollarSign} label="Valeur terminée" value={money(completedValue)} detail="Montants des prestations terminées" />
        </div>
        <div className="admin-dashboard-grid">
          <section className="panel admin-panel">
            <AdminPanelTitle icon={Activity} title="Livraisons des 7 derniers jours" />
            <div className="admin-chart-legend"><span><i /> Toutes</span><span><i /> Terminées</span></div>
            <div className="admin-activity-chart admin-large-chart" role="img" aria-label="Livraisons par jour sur sept jours">{dailyActivity.map((day) => <div key={day.dateKey} title={`${day.dateKey} : ${day.total} demandes, ${day.completed} terminées`}><span className="admin-activity-bar"><i style={{ height: `${Math.max(4, day.total / maxDailyActivity * 100)}%` }} /><b style={{ height: `${Math.max(3, day.completed / maxDailyActivity * 100)}%` }} /></span><small>{day.label}</small></div>)}</div>
          </section>
          <section className="panel admin-panel admin-status-panel">
            <AdminPanelTitle icon={BarChart3} title="Répartition par statut" />
            {Object.entries(statusNames).map(([status, label]) => <div className="admin-status-row" key={status}><span>{label}</span><div><i style={{ width: `${totalDeliveries ? Number(statusCounts[status as AppointmentStatus] ?? 0) / totalDeliveries * 100 : 0}%` }} /></div><strong>{statusCounts[status as AppointmentStatus] ?? 0}</strong></div>)}
          </section>
        </div>
        <section className="panel admin-panel">
          <AdminPanelTitle icon={FileText} title="Rapport des livraisons" action="/app/admin/deliveries" actionLabel="Consulter les données" />
          <p className="admin-muted">Le rapport exporte les réservations actuellement chargées par l’API, avec leur statut, leur client, leur livreur et leur montant.</p>
          <button className="button primary" onClick={exportReport}><Download size={17} /> Télécharger le rapport CSV</button>
        </section>
      </>}

      {view === 'users' && <section className="panel admin-panel">
        <AdminPanelTitle icon={UsersRound} title="Comptes de la plateforme" />
        <div className="admin-toolbar">
          <label className="admin-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un nom, un e-mail ou un téléphone…" /></label>
          <div className="admin-account-toolbar-actions">
            {adminUsers.length > 0 && <button className="button danger small" onClick={() => setConfirmDeleteAllUsers(true)} disabled={usersLoading || updatingUser !== null}><Trash2 size={15} /> Tout supprimer</button>}
            <button className="button secondary small" onClick={() => setUsersReloadKey((key) => key + 1)} disabled={usersLoading || updatingUser !== null}><RefreshCw size={15} /> Actualiser</button>
          </div>
        </div>
        {usersNotice && <p className="admin-data-note" role="status">{usersNotice}</p>}
        {usersLoading ? <AdminEmpty text="Chargement des comptes…" /> : (() => {
          const query = search.trim().toLocaleLowerCase();
          const rows = adminUsers.filter((item) => `${item.name} ${item.email} ${item.phone ?? ''} ${accountRoleNames[item.role]}`.toLocaleLowerCase().includes(query));
          return rows.length ? <div className="table-wrap"><table className="admin-table"><thead><tr><th>Compte</th><th>Type</th><th>Téléphone</th><th>Ville</th><th>Statut</th><th>Action administrateur</th></tr></thead><tbody>
            {rows.map((item) => <tr key={item.id}><td><strong>{item.name}</strong><small>{item.email}</small></td><td>{accountRoleNames[item.role]}</td><td>{item.phone || 'Non renseigné'}</td><td>{item.city || 'Non renseignée'}</td><td><span className={`admin-account-status ${item.isActive ? 'active' : 'inactive'}`}>{item.isActive ? 'Actif' : 'Désactivé'}</span></td><td><div className="admin-account-actions"><button className={`admin-account-action ${item.isActive ? 'disable' : 'enable'}`} disabled={updatingUser !== null} onClick={() => setUserToToggle(item)}>{item.isActive ? <><Ban size={14} /> Désactiver</> : <><Check size={14} /> Réactiver</>}</button><button className="admin-account-action delete" disabled={updatingUser !== null} onClick={() => setUserToDelete(item)}><Trash2 size={14} /> Supprimer</button></div></td></tr>)}
          </tbody></table></div> : <AdminEmpty text={adminUsers.length ? 'Aucun compte ne correspond à la recherche.' : 'Aucun compte client, livreur ou entreprise à afficher.'} />;
        })()}
        <p className="admin-data-note">La désactivation bloque la connexion en conservant l’historique. La suppression définitive efface le compte et ses données liées. Les comptes administrateurs ne sont pas modifiables depuis cette page.</p>
      </section>}

      {userToToggle && <div className="provider-logout-backdrop"><section className="provider-logout-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-account-toggle-title"><span>{userToToggle.isActive ? <Ban size={36} /> : <CheckCircle2 size={36} />}</span><h2 id="admin-account-toggle-title">{userToToggle.isActive ? 'Désactiver ce compte ?' : 'Réactiver ce compte ?'}</h2><p>{userToToggle.isActive ? `Le compte de ${userToToggle.name} ne pourra plus se connecter. Son historique sera conservé.` : `Le compte de ${userToToggle.name} pourra de nouveau se connecter.`}</p><div><button className="button secondary" onClick={() => setUserToToggle(null)} disabled={updatingUser !== null}>Annuler</button><button className="button primary" onClick={() => void confirmUserStatus()} disabled={updatingUser !== null}>{updatingUser ? 'Mise à jour…' : userToToggle.isActive ? 'Désactiver le compte' : 'Réactiver le compte'}</button></div></section></div>}
      {userToDelete && <div className="provider-logout-backdrop"><section className="provider-logout-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-account-delete-title"><span><Trash2 size={36} /></span><h2 id="admin-account-delete-title">Supprimer définitivement ce compte ?</h2><p>Le compte de {userToDelete.name} et ses données associées (courses, services et demandes de retrait) seront supprimés. Cette action est irréversible.</p><div><button className="button secondary" onClick={() => setUserToDelete(null)} disabled={updatingUser !== null}>Annuler</button><button className="button danger" onClick={() => void deleteUser()} disabled={updatingUser !== null}>{updatingUser ? 'Suppression…' : 'Supprimer définitivement'}</button></div></section></div>}
      {confirmDeleteAllUsers && <div className="provider-logout-backdrop"><section className="provider-logout-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-account-delete-all-title"><span><Trash2 size={36} /></span><h2 id="admin-account-delete-all-title">Supprimer tous les comptes ?</h2><p>Les {adminUsers.length} comptes clients, livreurs et entreprises ainsi que leurs données associées seront supprimés définitivement. Les comptes administrateurs seront conservés. Cette action est irréversible.</p><div><button className="button secondary" onClick={() => setConfirmDeleteAllUsers(false)} disabled={updatingUser !== null}>Annuler</button><button className="button danger" onClick={() => void deleteAllUsers()} disabled={updatingUser !== null}>{updatingUser ? 'Suppression…' : 'Tout supprimer'}</button></div></section></div>}
    </div>
  );
}

function AdminMetric({ icon: Icon, label, value, detail, tone = 'default' }: { icon: typeof Truck; label: string; value: string | number; detail: string; tone?: 'default' | 'success' | 'warning' | 'danger' | 'muted' }) {
  return <article className={`admin-metric-card ${tone}`}><span><Icon size={22} /></span><div><small>{label}</small><strong>{value}</strong><em>{detail}</em></div></article>;
}

function AdminPanelTitle({ icon: Icon, title, action, actionLabel }: { icon: typeof Truck; title: string; action?: string; actionLabel?: string }) {
  return <div className="admin-panel-title"><h2><Icon size={19} />{title}</h2>{action && <Link to={action}>{actionLabel} <ArrowRight size={14} /></Link>}</div>;
}

function AdminQuickAction({ icon: Icon, label, to }: { icon: typeof Truck; label: string; to: string }) {
  return <Link className="admin-quick-action" to={to}><span><Icon size={20} /></span><strong>{label}</strong><ArrowRight size={15} /></Link>;
}

function AdminInfoRow({ label, value }: { label: string; value: string }) {
  return <div className="admin-info-row"><span>{label}</span><strong>{value}</strong></div>;
}

function AdminEmpty({ text }: { text: string }) {
  return <div className="admin-empty"><PackageCheck size={24} /><span>{text}</span></div>;
}

function DeliveriesTable({ jobs, onStatusChange, updating, finance = false }: { jobs: Appointment[]; onStatusChange: (id: string, status: AppointmentStatus) => void; updating: string | null; finance?: boolean }) {
  if (!jobs.length) return <AdminEmpty text="Aucune livraison ne correspond à ces critères." />;
  return <div className="table-wrap"><table className="admin-table"><thead><tr><th>Livraison</th><th>Date et heure</th><th>Client</th><th>{finance ? 'Montant réservé' : 'Livreur'}</th><th>Destination</th><th>Statut</th><th>Action</th></tr></thead><tbody>
    {jobs.map((job) => <tr key={job.id}>
      <td><strong>#{job.id.slice(0, 8).toUpperCase()}</strong><small>{job.serviceTitle}</small></td>
      <td>{prettyDate(job.date)}<small>{job.time}</small></td>
      <td>{job.customer}</td>
      <td>{finance ? money(job.amount) : job.provider}</td>
      <td>{job.pickupContactName ? <><strong>Départ : {formatAddress(job.pickupAddress, job.pickupDistrict, job.pickupCity)}</strong><small>Remise : {job.pickupContactName} · {job.pickupContactPhone}</small><strong>Arrivée : {formatAddress(job.destinationAddress, job.destinationDistrict, job.destinationCity)}</strong><small>Réception : {job.recipientName} · {job.recipientPhone}</small><small>{packageTypeLabel(job.packageType)}</small>{job.notes && <small>Instructions : {job.notes}</small>}</> : job.address}</td>
      <td><StatusBadge status={job.status} /></td>
      <td><div className="admin-delivery-actions">
        {job.status === 'pending' && <button className="admin-confirm-button" disabled={updating === job.id} onClick={() => onStatusChange(job.id, 'confirmed')}><Check size={14} /> Valider</button>}
        {job.status === 'completion_requested' && <button className="admin-confirm-button" disabled={updating === job.id} onClick={() => onStatusChange(job.id, 'completed')}><CheckCircle2 size={14} /> Valider la livraison</button>}
        {['pending', 'confirmed'].includes(job.status) && <button className="admin-cancel-button" disabled={updating === job.id} onClick={() => onStatusChange(job.id, 'cancelled')}><XCircle size={14} /> Annuler</button>}
        {!['pending', 'confirmed', 'completion_requested'].includes(job.status) && <span className="admin-muted">—</span>}
      </div></td>
    </tr>)}
  </tbody></table></div>;
}

function TrackingCard({ job }: { job: Appointment }) {
  const steps: Array<{ label: string; state: 'done' | 'active' | 'waiting' }> = [
    { label: 'Demande créée', state: 'done' },
    { label: 'Confirmée', state: ['confirmed', 'in_progress', 'completion_requested', 'completed'].includes(job.status) ? 'done' : 'waiting' },
    { label: 'En cours de livraison', state: ['in_progress', 'completion_requested', 'completed'].includes(job.status) ? job.status === 'in_progress' ? 'active' : 'done' : 'waiting' },
    { label: 'Livrée', state: job.status === 'completed' ? 'done' : job.status === 'completion_requested' ? 'active' : 'waiting' },
  ];
  return <article className="admin-tracking-card"><div className="admin-tracking-heading"><div><strong>#{job.id.slice(0, 8).toUpperCase()}</strong><small>{job.serviceTitle} · {job.customer}</small></div><StatusBadge status={job.status} /></div><div className="admin-tracking-steps">{steps.map((step) => <div className={step.state} key={step.label}><i>{step.state === 'done' ? <Check size={12} /> : null}</i><span>{step.label}</span></div>)}</div><div className="admin-tracking-footer"><span><CalendarDays size={14} />{prettyDate(job.date)} · {job.time}</span><span><MapPin size={14} />{job.address}</span></div></article>;
}
