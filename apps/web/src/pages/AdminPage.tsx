import {
  Activity, ArrowRight, BarChart3, Building2, CalendarDays, Check, CircleDollarSign,
  Clock3, Download, FilePlus2, FileText, MapPin, PackageCheck, Plus, RefreshCw,
  Search, ShieldCheck, Star, Truck, UsersRound, WalletCards, XCircle, Ban, CheckCircle2, Trash2,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import BrandName from '../components/BrandName';
import AccountInfoForm, { EditAccountInfoButton } from '../components/AccountInfoForm';
import AdminTrackingView from '../components/AdminTrackingView';
import StatusBadge from '../components/StatusBadge';
import { apiRequest, fetchAdminDriverPhotoUrl, mapAdminDriverAssignments, mapAdminUser, mapWithdrawalRequest } from '../lib/api';
import { useApp } from '../lib/useApp';
import { formatAddress, money, packageTypeLabel, prettyDate, transportModeLabel } from '../lib/format';
import { actualDropoffAt, actualPickupAt, beninDateTime, formatDurationBetween, isDeliveryLate, statusEventAt } from '../lib/trackingUtils';
import type { AdminDriverAssignments, AdminRecord, AdminUser, Appointment, AppointmentStatus, CourierTransport, WithdrawalRequest, WithdrawalStatus } from '../lib/types';

type AdminView = 'dashboard' | 'profile' | 'deliveries' | 'deliveryNew' | 'drivers' | 'tracking' | 'payments' | 'analytics' | 'users';
type PeriodMetrics = { from: string; to: string; total: number; statuses: Record<string, number>; on_time: number; late: number; punctuality_rate: number | null; punctuality_sample: number; failure_rate: number; complaints: number; billed: number; collected: number; outstanding: number; expenses: number; estimated_result: number };
type PeriodAnalytics = { current_period: PeriodMetrics; previous_period: PeriodMetrics };
type DriverAuditRow = {
  id: string;
  driverKey: string;
  driverName: string;
  driverPhone: string | null;
  reference: string;
  date: string;
  status: AppointmentStatus;
  pickupAddressSummary: string;
  addressSummary: string;
  zones: string[];
  searchText: string;
  pickupDepartedAt: string | null;
  pickupArrivedAt: string | null;
  deliveryDepartedAt: string | null;
  destinationArrivedAt: string | null;
  parcelHandedOverAt: string | null;
  scheduledDeadlineAt: string | null;
  incidents: Appointment['incidents'];
  isLocalDemo: boolean;
};

const localDeliveryExamples: DriverAuditRow[] = [
  {
    id: 'local-simu-001', driverKey: 'local-driver-koffi', driverName: 'TEST · Koffi Agossou', driverPhone: '+229 00 00 00 01 · fictif',
    reference: 'SIMU-001', date: '2026-12-14', status: 'completed',
    pickupAddressSummary: 'Point de retrait de démonstration · Cotonou', addressSummary: 'Quartier Agla · Cotonou', zones: ['Cotonou'],
    searchText: 'Koffi Agossou +229 00 00 00 01 SIMU-001 Quartier Agla Cotonou Avenue de démonstration',
    pickupDepartedAt: '2026-12-14T08:00:00+01:00', pickupArrivedAt: '2026-12-14T08:22:00+01:00',
    deliveryDepartedAt: '2026-12-14T08:30:00+01:00', destinationArrivedAt: '2026-12-14T09:14:00+01:00',
    parcelHandedOverAt: '2026-12-14T09:20:00+01:00', scheduledDeadlineAt: '2026-12-14T09:30:00+01:00', incidents: [], isLocalDemo: true,
  },
  {
    id: 'local-simu-002', driverKey: 'local-driver-aicha', driverName: 'TEST · Aïcha Hounkpatin', driverPhone: '+229 00 00 00 02 · fictif',
    reference: 'SIMU-002', date: '2026-12-13', status: 'completed',
    pickupAddressSummary: 'Pharmacie de démonstration · Cotonou', addressSummary: 'Quartier Zogbo · Cotonou', zones: ['Cotonou'],
    searchText: 'Aïcha Hounkpatin +229 00 00 00 02 SIMU-002 Quartier Zogbo Cotonou Pharmacie de démonstration',
    pickupDepartedAt: '2026-12-13T08:00:00+01:00', pickupArrivedAt: '2026-12-13T08:28:00+01:00',
    deliveryDepartedAt: '2026-12-13T08:35:00+01:00', destinationArrivedAt: '2026-12-13T10:00:00+01:00',
    parcelHandedOverAt: '2026-12-13T10:05:00+01:00', scheduledDeadlineAt: '2026-12-13T09:30:00+01:00', incidents: [], isLocalDemo: true,
  },
  {
    id: 'local-simu-003', driverKey: 'local-driver-mariam', driverName: 'TEST · Mariam Soglo', driverPhone: '+229 00 00 00 03 · fictif',
    reference: 'SIMU-003', date: '2026-12-12', status: 'cancelled',
    pickupAddressSummary: 'Adresse de démonstration · Cotonou', addressSummary: 'Quartier Fidjrossè · Cotonou', zones: ['Cotonou'],
    searchText: 'Mariam Soglo +229 00 00 00 03 SIMU-003 Quartier Fidjrossè Cotonou Rue de test',
    pickupDepartedAt: null, pickupArrivedAt: null, deliveryDepartedAt: null, destinationArrivedAt: null,
    parcelHandedOverAt: null, scheduledDeadlineAt: '2026-12-12T11:00:00+01:00', incidents: [], isLocalDemo: true,
  },
  {
    id: 'local-simu-004', driverKey: 'local-driver-idrissou', driverName: 'TEST · Idrissou Bio', driverPhone: '+229 00 00 00 04 · fictif',
    reference: 'SIMU-004', date: '2026-12-14', status: 'in_progress',
    pickupAddressSummary: 'Marché de test · Cotonou', addressSummary: 'Quartier Cadjèhoun · Cotonou', zones: ['Cotonou'],
    searchText: 'Idrissou Bio +229 00 00 00 04 SIMU-004 Quartier Cadjèhoun Cotonou Marché de test Panne',
    pickupDepartedAt: '2026-12-14T10:00:00+01:00', pickupArrivedAt: '2026-12-14T10:18:00+01:00',
    deliveryDepartedAt: '2026-12-14T10:29:00+01:00', destinationArrivedAt: null,
    parcelHandedOverAt: null, scheduledDeadlineAt: '2026-12-14T11:00:00+01:00',
    incidents: [{ id: 'local-incident-004', title: 'Incident de test', kind: 'panne', description: 'Panne fictive signalée pour vérifier l’affichage.', startedAt: '2026-12-14T10:35:00+01:00', occurredAt: '2026-12-14T10:35:00+01:00', endedAt: '', vehicle: '', consequence: '', solution: '', cause: '' }],
    isLocalDemo: true,
  },
  {
    id: 'local-simu-005', driverKey: 'local-driver-romuald', driverName: 'TEST · Romuald Dossou', driverPhone: '+229 00 00 00 05 · fictif',
    reference: 'SIMU-005', date: '2026-12-14', status: 'in_progress',
    pickupAddressSummary: 'Adresse de test · Cotonou', addressSummary: 'Quartier Akassato · Abomey-Calavi', zones: ['Cotonou', 'Abomey-Calavi'],
    searchText: 'Romuald Dossou +229 00 00 00 05 SIMU-005 Quartier Akassato Abomey-Calavi Cotonou Carrefour de test',
    pickupDepartedAt: '2026-12-14T09:00:00+01:00', pickupArrivedAt: '2026-12-14T09:20:00+01:00',
    deliveryDepartedAt: '2026-12-14T09:28:00+01:00', destinationArrivedAt: '2026-12-14T10:05:00+01:00',
    parcelHandedOverAt: null, scheduledDeadlineAt: '2026-12-14T10:30:00+01:00', incidents: [], isLocalDemo: true,
  },
];

function normalizeDriverSearch(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

function normalizeDeliveryZone(value: string) {
  const trimmed = value.trim();
  const normalized = normalizeDriverSearch(trimmed).replace(/[\s_-]+/g, ' ');
  if (normalized.includes('abomey') || normalized.includes('calavi')) return 'Abomey-Calavi';
  if (normalized.includes('cotonou')) return 'Cotonou';
  return trimmed.replace(/\s+/g, ' ');
}

const viewCopy: Record<AdminView, { title: string; subtitle: ReactNode }> = {
  dashboard: { title: 'Tableau de bord', subtitle: <>Suivez l’activité réelle de vos livraisons <BrandName />.</> },
  profile: { title: 'Profil entreprise', subtitle: 'Consultez le profil de l’espace administrateur Sylas.' },
  deliveries: { title: 'Gestion des livraisons', subtitle: 'Recherchez et gérez les demandes enregistrées sur la plateforme.' },
  deliveryNew: { title: 'Création de livraison', subtitle: 'Créez une demande pour un client déjà inscrit et choisissez un service disponible.' },
  drivers: { title: 'Livreurs affectés', subtitle: 'Consultez les affectations réelles et les livraisons associées.' },
  tracking: { title: 'Suivi des livraisons', subtitle: 'Contrôlez les déplacements des livreurs, les événements réels et le parcours des colis.' },
  payments: { title: 'Paiements et factures', subtitle: 'Consultez les montants des prestations selon leur statut.' },
  analytics: { title: 'Statistiques et rapports', subtitle: 'Analysez l’activité enregistrée et exportez les réservations.' },
  users: { title: 'Gestion des comptes', subtitle: 'Consultez les comptes particuliers, livreurs et entreprises, puis désactivez ou réactivez leur accès.' },
};

const statusNames: Record<AppointmentStatus, string> = {
  failed: 'Échouée',
  pending: 'En attente',
  confirmed: 'Confirmée',
  in_progress: 'En cours',
  completion_requested: 'À confirmer',
  completed: 'Livrée',
  cancelled: 'Annulée',
};

const adminRecordTypeNames: Record<AdminRecord['record_type'], string> = {
  incident: 'Incident',
  expense: 'Dépense',
  complaint: 'Réclamation',
  vehicle: 'Véhicule',
  vehicle_maintenance: 'Entretien du véhicule',
  absence: 'Absence',
  compensation: 'Indemnisation',
  churn: 'Départ de livreur',
  corrective_action: 'Action corrective',
  invoice_payment: 'Facture / paiement manuel',
  rating: 'Avis client',
};

const adminRecordFieldNames: Record<string, string> = {
  action: 'Action prévue',
  amount: 'Montant',
  billed_amount: 'Montant facturé',
  cause: 'Cause',
  cause_confidence: 'Fiabilité de la cause',
  category: 'Catégorie',
  comment: 'Commentaire',
  consequence: 'Conséquence',
  cost: 'Coût',
  date: 'Date',
  description: 'Description',
  due_date: 'Échéance',
  ended_at: 'Fin',
  metric: 'Indicateur',
  owner: 'Responsable',
  paid_amount: 'Montant réglé',
  payment_method: 'Mode de paiement',
  problem: 'Problème',
  rating: 'Note',
  reason: 'Motif',
  reference: 'Référence',
  response: 'Réponse',
  result: 'Résultat',
  review_count: 'Nombre d’avis',
  solution: 'Solution',
  started_at: 'Début',
  starts_on: 'Début',
  status: 'Statut',
  vehicle: 'Véhicule',
};

const adminRecordStatusNames: Record<string, string> = {
  active: 'Actif',
  bad_experience: 'Expérience insatisfaisante',
  cancelled: 'Annulée',
  completed: 'Terminée',
  confirmed: 'Confirmée',
  failed: 'Échouée',
  in_progress: 'En cours',
  paid: 'Réglé',
  pending: 'En attente',
  resolved: 'Résolue',
  started: 'Commencé',
};

const transportModeNames: Record<string, string> = { motorcycle: 'Moto', car: 'Voiture', bicycle: 'Vélo' };
const vehicleVerificationNames: Record<string, string> = { verified: 'Vérifié', unverified: 'Non vérifié', incomplete: 'À compléter' };
const deliveryEventNames: Record<AppointmentStatus, string> = {
  pending: 'En attente de récupération',
  confirmed: 'Livraison acceptée',
  in_progress: 'Colis récupéré · livraison en cours',
  completion_requested: 'Colis remis au destinataire · en attente de confirmation',
  completed: 'Livraison confirmée par le client',
  failed: 'Livraison échouée',
  cancelled: 'Livraison annulée',
};

function beninDatePart(value: string | null, emptyLabel: string) {
  if (!value) return emptyLabel;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? emptyLabel : new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Porto-Novo', dateStyle: 'short' }).format(parsed);
}

function beninTimePart(value: string | null, emptyLabel: string) {
  if (!value) return emptyLabel;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? emptyLabel : new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Porto-Novo', hour: '2-digit', minute: '2-digit' }).format(parsed);
}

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

function adminRecordFieldLabel(key: string) {
  return adminRecordFieldNames[key] ?? key.replaceAll('_', ' ').replace(/^./, (letter) => letter.toLocaleUpperCase());
}

function adminRecordFieldValue(key: string, value: string | number | boolean | null) {
  if (value == null || value === '') return 'Non renseigné';
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (['amount', 'billed_amount', 'cost', 'paid_amount'].includes(key)) {
    const amount = Number(value);
    return Number.isFinite(amount) ? money(amount) : String(value);
  }
  if (key === 'rating') return `${value} / 5`;
  if (key === 'review_count') return `${value} avis`;
  if (key === 'status') return adminRecordStatusNames[String(value)] ?? String(value).replaceAll('_', ' ');
  if (key.endsWith('_at')) return beninDateTimeLabel(String(value));
  if (key === 'date' || key.endsWith('_date') || key.endsWith('_on')) return prettyDate(String(value).slice(0, 10));
  return String(value);
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function tomorrowDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return localDateKey(date);
}

function toBeninDateTimeInput(value: string | null) {
  if (!value) return '';
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Africa/Porto-Novo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(value)).replace(' ', 'T');
}

function beninDateTimeLabel(value: string | null) {
  return value ? new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Africa/Porto-Novo', dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(value)) : 'Non enregistré';
}

function beninDateTimeToIso(value: string) {
  return value ? `${value}:00+01:00` : null;
}

function deliveryDeadlineResult(delivery: Appointment) {
  const actualEnd = actualDropoffAt(delivery);
  if (!actualEnd || !delivery.date || !delivery.time || delivery.serviceDurationMinutes <= 0) {
    return 'Non déterminable : heure réelle ou délai prévu manquant';
  }
  const scheduledStart = new Date(`${delivery.date}T${delivery.time.slice(0, 5)}:00+01:00`).getTime();
  const actualEndMs = new Date(actualEnd).getTime();
  if (!Number.isFinite(scheduledStart) || !Number.isFinite(actualEndMs)) {
    return 'Non déterminable : horaire invalide';
  }
  const deadline = scheduledStart + delivery.serviceDurationMinutes * 60_000;
  return actualEndMs <= deadline ? 'Délai prévu respecté' : 'Délai prévu dépassé';
}

function AdminDeliveryTraceEditor({ delivery, onSaved }: { delivery: Appointment; onSaved: () => void }) {
  const [pickupDeparture, setPickupDeparture] = useState(toBeninDateTimeInput(delivery.pickupDepartureAt));
  const [deliveryDeparture, setDeliveryDeparture] = useState(toBeninDateTimeInput(delivery.deliveryDepartureAt));
  const [pickupWeather, setPickupWeather] = useState(delivery.pickupDepartureWeather);
  const [deliveryWeather, setDeliveryWeather] = useState(delivery.deliveryDepartureWeather);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest(`/admin/appointments/${delivery.id}/operations`, {
        method: 'PATCH',
        body: JSON.stringify({
          pickup_departure_at: beninDateTimeToIso(pickupDeparture),
          delivery_departure_at: beninDateTimeToIso(deliveryDeparture),
          pickup_departure_weather: pickupWeather.trim(),
          delivery_departure_weather: deliveryWeather.trim(),
        }),
      });
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer le suivi de cette livraison.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-delivery-fact admin-delivery-trace-fact">
      <h3>Départs, météo et délai</h3>
      <dl>
        <div><dt>Départ vers le point de récupération</dt><dd>{beninDateTime(delivery.pickupDepartureAt, 'Non enregistré')}</dd></div>
        <div><dt>Météo au départ vers la récupération</dt><dd>{delivery.pickupDepartureWeather || 'Non renseignée'}</dd></div>
        <div><dt>Départ vers la destination</dt><dd>{beninDateTime(delivery.deliveryDepartureAt, 'Non enregistré')}</dd></div>
        <div><dt>Météo au départ vers la destination</dt><dd>{delivery.deliveryDepartureWeather || 'Non renseignée'}</dd></div>
        <div><dt>Respect du délai</dt><dd>{deliveryDeadlineResult(delivery)}</dd></div>
      </dl>
      <form className="admin-delivery-trace-form" onSubmit={(event) => void save(event)}>
        <label>Heure réelle du départ vers le point de récupération<input type="datetime-local" value={pickupDeparture} onChange={(event) => setPickupDeparture(event.target.value)} /></label>
        <label>Heure réelle du départ vers la destination<input type="datetime-local" value={deliveryDeparture} onChange={(event) => setDeliveryDeparture(event.target.value)} /></label>
        <label>Météo constatée au départ vers le point de récupération<input maxLength={200} value={pickupWeather} onChange={(event) => setPickupWeather(event.target.value)} placeholder="À renseigner d’après l’observation" /></label>
        <label>Météo constatée au départ vers la destination<input maxLength={200} value={deliveryWeather} onChange={(event) => setDeliveryWeather(event.target.value)} placeholder="À renseigner d’après l’observation" /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="button secondary small" type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer le suivi'}</button>
      </form>
      <div className="admin-delivery-incidents">
        <strong>Accident ou incident pendant la livraison</strong>
        {delivery.incidents.length ? delivery.incidents.map((incident) => (
          <article key={incident.id}>
            <b>{incident.title}</b>
            <span>{incident.kind || 'Type non précisé'}{incident.startedAt ? ` · Début : ${beninDateTime(incident.startedAt)}` : ''}{incident.endedAt ? ` · Fin : ${beninDateTime(incident.endedAt)}` : ''}</span>
            {incident.description && <p>{incident.description}</p>}
            {incident.consequence && <p>{incident.consequence}</p>}
            {incident.cause && <small>Cause consignée : {incident.cause}</small>}
            {incident.solution && <small>Suite donnée : {incident.solution}</small>}
          </article>
        )) : <span>Aucun accident ou incident enregistré pour cette livraison.</span>}
      </div>
    </section>
  );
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
  const [deliveryFrom, setDeliveryFrom] = useState('');
  const [deliveryTo, setDeliveryTo] = useState('');
  const [deliveryDriver, setDeliveryDriver] = useState('all');
  const [deliveryZone, setDeliveryZone] = useState('all');
  const [selectedDelivery, setSelectedDelivery] = useState<Appointment | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersReloadKey, setUsersReloadKey] = useState(0);
  const [driverAssignments, setDriverAssignments] = useState<AdminDriverAssignments | null>(null);
  const [driversLoading, setDriversLoading] = useState(false);
  const [driversError, setDriversError] = useState('');
  const [driversReloadKey, setDriversReloadKey] = useState(0);
  const [driverSearch, setDriverSearch] = useState('');
  const [driverStatusFilter, setDriverStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [driverZoneFilter, setDriverZoneFilter] = useState('all');
  const [expandedDriverAuditId, setExpandedDriverAuditId] = useState<string | null>(null);
  const [driverSortOrder, setDriverSortOrder] = useState<'newest' | 'oldest' | 'status'>('newest');
  const [showLocalDriverExamples, setShowLocalDriverExamples] = useState(false);
  const [updatingUser, setUpdatingUser] = useState<string | null>(null);
  const [userToToggle, setUserToToggle] = useState<AdminUser | null>(null);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [confirmDeleteAllUsers, setConfirmDeleteAllUsers] = useState(false);
  const [usersNotice, setUsersNotice] = useState('');
  const [withdrawalRows, setWithdrawalRows] = useState<WithdrawalRequest[]>([]);
  const [withdrawalsLoading, setWithdrawalsLoading] = useState(false);
  const [updatingWithdrawal, setUpdatingWithdrawal] = useState<string | null>(null);
  const [editingAccountInfo, setEditingAccountInfo] = useState(false);
  const [periodFrom, setPeriodFrom] = useState(() => `${localDateKey(new Date()).slice(0, 7)}-01`);
  const [periodTo, setPeriodTo] = useState(() => localDateKey(new Date()));
  const [periodAnalytics, setPeriodAnalytics] = useState<PeriodAnalytics | null>(null);
  const [reportRecords, setReportRecords] = useState<AdminRecord[]>([]);
  const [periodLoading, setPeriodLoading] = useState(false);
  const [periodLoadError, setPeriodLoadError] = useState('');
  const [deliveryForm, setDeliveryForm] = useState({
    customer_email: '',
    service_id: '',
    date: tomorrowDate(),
    time: '09:00',
    address: '',
    requested_transport_mode: 'motorcycle' as CourierTransport,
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

  useEffect(() => {
    if (view !== 'dashboard' && view !== 'analytics') return undefined;
    let active = true;
    setPeriodLoading(true);
    setPeriodLoadError('');
    Promise.all([
      apiRequest<Record<string, unknown>>(`/admin/analytics?from=${encodeURIComponent(periodFrom)}&to=${encodeURIComponent(periodTo)}`),
      apiRequest<AdminRecord[]>('/admin/records'),
    ]).then(([raw, records]) => {
        if (!active) return;
        setReportRecords(records);
        const normalize = (value: unknown): PeriodMetrics => {
          const row = (value ?? {}) as Record<string, unknown>;
          return {
            from: String(row.from ?? periodFrom), to: String(row.to ?? periodTo),
            total: Number(row.total ?? 0), statuses: (row.statuses ?? {}) as Record<string, number>,
            on_time: Number(row.on_time ?? 0), late: Number(row.late ?? 0),
            punctuality_rate: row.punctuality_rate == null ? null : Number(row.punctuality_rate),
            punctuality_sample: Number(row.punctuality_sample ?? 0), failure_rate: Number(row.failure_rate ?? 0),
            complaints: Number(row.complaints ?? 0), billed: Number(row.billed ?? 0), collected: Number(row.collected ?? 0),
            outstanding: Number(row.outstanding ?? 0), expenses: Number(row.expenses ?? 0), estimated_result: Number(row.estimated_result ?? 0),
          };
        };
        setPeriodAnalytics({ current_period: normalize(raw.current_period), previous_period: normalize(raw.previous_period) });
      })
      .catch((reason) => {
        if (active) {
          const message = reason instanceof Error ? reason.message : 'Impossible de charger les indicateurs de période.';
          setError(message);
          setPeriodLoadError(message);
        }
      })
      .finally(() => { if (active) setPeriodLoading(false); });
    return () => { active = false; };
  }, [view, periodFrom, periodTo]);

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
    const searchable = `${item.id} ${item.serviceTitle} ${item.customer} ${item.provider} ${item.address} ${item.pickupAddress} ${item.destinationAddress} ${item.pickupCity} ${item.destinationCity} ${item.pickupDistrict} ${item.destinationDistrict}`.toLocaleLowerCase();
    const matchesSearch = !query || searchable.includes(query);
    const matchesFrom = !deliveryFrom || item.date >= deliveryFrom;
    const matchesTo = !deliveryTo || item.date <= deliveryTo;
    const matchesDriver = deliveryDriver === 'all' || item.providerId === deliveryDriver;
    const zones = [formatAddress(item.pickupCity, item.pickupDistrict), formatAddress(item.destinationCity, item.destinationDistrict)];
    const matchesZone = deliveryZone === 'all' || zones.includes(deliveryZone);
    return matchesStatus && matchesSearch && matchesFrom && matchesTo && matchesDriver && matchesZone;
  });
  const deliveryDrivers = Array.from(new Map(appointments.map((item) => [item.providerId, item.provider])).entries());
  const deliveryZones = Array.from(new Set(appointments.flatMap((item) => [
    formatAddress(item.pickupCity, item.pickupDistrict), formatAddress(item.destinationCity, item.destinationDistrict),
  ]).filter(Boolean)));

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
      jobs: Appointment[];
    }>();
    for (const job of appointments) {
      const current = rows.get(job.providerId) ?? {
        id: job.providerId,
        name: job.provider,
        jobs: [],
      };
      current.jobs.push(job);
      rows.set(job.providerId, current);
    }
    return [...rows.values()].sort((a, b) => b.jobs.length - a.jobs.length || a.name.localeCompare(b.name));
  }, [appointments]);

  const driverZoneOptions = useMemo(() => {
    const realCities = (driverAssignments?.assignedDrivers ?? []).flatMap((driver) => driver.deliveries.flatMap((delivery) => [delivery.pickupCity, delivery.destinationCity]));
    const demoCities = showLocalDriverExamples ? localDeliveryExamples.flatMap((row) => row.zones) : [];
    return [...new Set([...realCities, ...demoCities].filter(Boolean).map(normalizeDeliveryZone))]
      .sort((a, b) => a.localeCompare(b, 'fr'));
  }, [driverAssignments, showLocalDriverExamples]);

  useEffect(() => {
    if (driverZoneFilter !== 'all' && !driverZoneOptions.includes(driverZoneFilter)) setDriverZoneFilter('all');
  }, [driverZoneFilter, driverZoneOptions]);

  const driverAuditRows = useMemo(() => {
    const query = normalizeDriverSearch(driverSearch.trim());
    const realRows: DriverAuditRow[] = (driverAssignments?.assignedDrivers ?? []).flatMap((driver) => driver.deliveries.map((delivery) => ({
      id: delivery.id,
      driverKey: driver.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      reference: delivery.id.slice(0, 8).toUpperCase(),
      date: delivery.date,
      status: delivery.status,
      pickupAddressSummary: formatAddress(delivery.pickupAddress, delivery.pickupDistrict, delivery.pickupCity),
      addressSummary: formatAddress(delivery.destinationAddress || delivery.address, delivery.destinationDistrict, delivery.destinationCity || driver.city),
      zones: [...new Set([delivery.pickupCity, delivery.destinationCity].filter(Boolean).map(normalizeDeliveryZone))],
      searchText: [driver.name, driver.phone, driver.city, delivery.id, delivery.serviceTitle, delivery.address, delivery.pickupAddress, delivery.pickupCity, delivery.pickupDistrict, delivery.destinationAddress, delivery.destinationCity, delivery.destinationDistrict].filter(Boolean).join(' '),
      pickupDepartedAt: delivery.pickupDepartedAt,
      pickupArrivedAt: delivery.pickupArrivedAt,
      deliveryDepartedAt: delivery.deliveryDepartedAt,
      destinationArrivedAt: delivery.destinationArrivedAt,
      parcelHandedOverAt: delivery.parcelHandedOverAt,
      scheduledDeadlineAt: delivery.scheduledDeadlineAt,
      incidents: delivery.incidents,
      isLocalDemo: false,
    })));
    const sourceRows = showLocalDriverExamples ? [...realRows, ...localDeliveryExamples] : realRows;
    return sourceRows
      .filter((row) => driverStatusFilter === 'all' || row.status === driverStatusFilter)
      .filter((row) => driverZoneFilter === 'all' || row.zones.includes(driverZoneFilter))
      .filter((row) => !query || normalizeDriverSearch(`${row.driverName} ${row.driverPhone ?? ''} ${row.reference} ${row.id} ${row.addressSummary} ${row.searchText}`).includes(query))
      .sort((a, b) => driverSortOrder === 'status'
        ? a.status.localeCompare(b.status) || a.date.localeCompare(b.date)
        : driverSortOrder === 'oldest' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
  }, [driverAssignments, driverSearch, driverStatusFilter, driverZoneFilter, driverSortOrder, showLocalDriverExamples]);

  if (!user) return null;
  const adminDisplayName = user.role === 'admin' ? 'Sylas' : user.name;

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
    const periodJobs = appointments.filter((item) => item.createdAt.slice(0, 10) >= periodFrom && item.createdAt.slice(0, 10) <= periodTo);
    const periodRecords = reportRecords.filter((record) => {
      const eventDate = String(record.data.date ?? record.data.starts_on ?? record.data.started_at ?? record.created_at).slice(0, 10);
      return eventDate >= periodFrom && eventDate <= periodTo;
    });
    const rows: Array<Array<string | number>> = [
      ['Type', 'ID', 'Livraison liée', 'Titre', 'Client', 'Livreur', 'Départ', 'Arrivée', 'Date', 'Heure prévue', 'Début réel', 'Fin réelle', 'Statut', 'Véhicule', 'Prix annoncé', 'Mobile Money encaissé', 'Dépenses liées', 'Détail'],
      ...periodJobs.map((item) => {
        const expensesForJob = periodRecords.filter((record) => record.appointment_id === item.id && ['expense', 'compensation'].includes(record.record_type)).reduce((sum, record) => sum + Number(record.data.amount ?? 0), 0);
        return ['Livraison', item.id, item.id, item.serviceTitle, item.customer, item.provider,
          formatAddress(item.pickupAddress, item.pickupDistrict, item.pickupCity), formatAddress(item.destinationAddress, item.destinationDistrict, item.destinationCity),
          item.date, item.time, item.actualStartAt ?? '', item.actualEndAt ?? '', statusNames[item.status], item.assignedVehicle,
          item.amount ?? '', item.payment?.status === 'paid' ? item.payment.amount : '', expensesForJob, ''];
      }),
      ...periodRecords.map((record) => ['Registre', record.id, record.appointment_reference, record.title, record.subject_user_name, '', '', '',
        String(record.data.date ?? record.data.starts_on ?? record.data.started_at ?? record.created_at).slice(0, 10), '', '', '', record.record_type, '',
        record.data.billed_amount == null ? '' : String(record.data.billed_amount), record.data.paid_amount == null ? '' : String(record.data.paid_amount),
        record.data.amount == null && record.data.cost == null ? '' : String(record.data.amount ?? record.data.cost), JSON.stringify(record.data)]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(';')).join('\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `sylas-rapport-${periodFrom}-${periodTo}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`dashboard-page admin-page admin-view-${view}`}>
      {view === 'dashboard'
        ? <section className="admin-welcome"><div><span className="eyebrow">Espace administrateur <BrandName /></span><h1>Bonjour, {adminDisplayName} !</h1><p>{copy.subtitle}</p></div><Link className="button primary" to="/app/admin/deliveries/new"><Plus size={17} /> Créer une livraison</Link></section>
        : <section className="admin-page-hero"><div><span className="eyebrow">Espace administrateur <BrandName /></span><h1>{copy.title}</h1><p>{copy.subtitle}</p></div><img src="/images/sylas-home-courier.png" alt="" /></section>}

      {error && <div className="auth-error" role="alert">{error}</div>}

      {view === 'dashboard' && <>
        <AdminPeriodPanel from={periodFrom} to={periodTo} onFromChange={setPeriodFrom} onToChange={setPeriodTo} data={periodAnalytics} loading={periodLoading} loadError={periodLoadError} onExport={exportReport} />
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
            <AdminPanelTitle icon={UsersRound} title="Livreurs associés aux livraisons" action="/app/admin/drivers" actionLabel="Voir les livreurs" />
            {dashboardDrivers.length ? <div className="admin-driver-list">{dashboardDrivers.slice(0, 4).map((driver) => <div key={driver.id}><span className="admin-driver-avatar">{driver.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><div><strong>{driver.name}</strong><small>{driver.jobs.length} livraison(s) enregistrée(s)</small></div><b>{driver.jobs.filter((job) => job.status === 'in_progress').length} en cours</b></div>)}</div> : <AdminEmpty text="Aucune livraison n’est encore associée à un livreur." />}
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
          <AdminPanelTitle icon={Building2} title="Informations du compte" actionNode={!editingAccountInfo && <EditAccountInfoButton onClick={() => setEditingAccountInfo(true)} />} />
          <div className="admin-profile-card"><span className="admin-profile-avatar">{user.role === 'admin' ? 'SY' : user.avatar}</span><div><h2>{user.name}</h2><span className="admin-verified"><ShieldCheck size={15} /> Accès administrateur Sylas</span></div></div>
          {editingAccountInfo ? <AccountInfoForm user={user} onCancel={() => setEditingAccountInfo(false)} onSaved={() => setEditingAccountInfo(false)} /> : <>
          <AdminInfoRow label="Nom du compte" value={user.name} />
          <AdminInfoRow label="Adresse e-mail" value={user.email} />
          <AdminInfoRow label="Téléphone" value={user.phone || 'Non renseigné'} />
          <AdminInfoRow label="Ville" value={user.city || 'Non renseignée'} />
          <AdminInfoRow label="Statut du compte" value={user.isActive ? 'Actif' : 'Désactivé'} />
          </>}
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
          <input type="date" aria-label="À partir du" value={deliveryFrom} onChange={(event) => setDeliveryFrom(event.target.value)} />
          <input type="date" aria-label="Jusqu’au" value={deliveryTo} onChange={(event) => setDeliveryTo(event.target.value)} />
          <select value={deliveryDriver} onChange={(event) => setDeliveryDriver(event.target.value)} aria-label="Filtrer par livreur"><option value="all">Tous les livreurs</option>{deliveryDrivers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          <select value={deliveryZone} onChange={(event) => setDeliveryZone(event.target.value)} aria-label="Filtrer par zone"><option value="all">Toutes les zones</option>{deliveryZones.map((zone) => <option key={zone} value={zone}>{zone}</option>)}</select>
          <button className="button secondary small" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15} /> Actualiser</button>
        </div>
        <DeliveriesTable jobs={filteredAppointments} onStatusChange={changeDeliveryStatus} updating={updating} onDetails={setSelectedDelivery} />
      </section>}

      {view === 'deliveryNew' && <div className="admin-create-grid">
        <form className="panel admin-panel admin-delivery-form" onSubmit={(event) => void submitDelivery(event)}>
          <AdminPanelTitle icon={FilePlus2} title="Nouvelle demande de livraison" />
          <p className="admin-muted">La commande sera créée pour un client déjà inscrit. Le livreur et le prix seront repris du service choisi.</p>
          <label>Adresse e-mail du client<input type="email" required maxLength={254} value={deliveryForm.customer_email} onChange={(event) => setDeliveryForm({ ...deliveryForm, customer_email: event.target.value })} placeholder="client@exemple.com" /></label>
          <label>Service à réserver<select required value={deliveryForm.service_id} onChange={(event) => {
            const nextService = services.find((service) => service.id === event.target.value);
            setDeliveryForm({ ...deliveryForm, service_id: event.target.value, requested_transport_mode: nextService?.transportModes[0] ?? deliveryForm.requested_transport_mode });
          }}><option value="">Sélectionner un service</option>{services.map((service) => <option key={service.id} value={service.id}>{service.title} · {service.provider} · {money(service.price)}</option>)}</select></label>
          <label>Type de véhicule souhaité<select required value={deliveryForm.requested_transport_mode} onChange={(event) => setDeliveryForm({ ...deliveryForm, requested_transport_mode: event.target.value as CourierTransport })}>
            {Object.entries(transportModeNames).filter(([mode]) => {
              const selectedService = services.find((service) => service.id === deliveryForm.service_id);
              return !selectedService?.transportModes.length || selectedService.transportModes.includes(mode as 'motorcycle' | 'car' | 'bicycle');
            }).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
          </select></label>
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
            return service ? <><div className="admin-summary-line"><span>Service</span><strong>{service.title}</strong></div><div className="admin-summary-line"><span>Livreur associé</span><strong>{service.provider}</strong></div><div className="admin-summary-line"><span>Véhicule souhaité</span><strong>{transportModeNames[deliveryForm.requested_transport_mode]}</strong></div><div className="admin-summary-line"><span>Ville du service</span><strong>{service.city}</strong></div><div className="admin-summary-total"><span>Montant estimé</span><strong>{money(service.price)}</strong></div></> : null;
          })() : <AdminEmpty text="Choisissez un service pour afficher son livreur et son montant." />}
          <p className="admin-data-note">L’adresse e-mail doit appartenir à un compte client actif. La demande restera en attente de confirmation du livreur.</p>
        </aside>
      </div>}

      {view === 'drivers' && <section className="panel admin-panel">
        <AdminPanelTitle icon={UsersRound} title="Livreurs associés à des livraisons" action="/app/admin/deliveries" actionLabel="Voir les livraisons" />
        <div className="admin-toolbar">
          <label className="admin-search"><Search size={17} /><input value={driverSearch} onChange={(event) => setDriverSearch(event.target.value)} placeholder="Livreur, téléphone, référence, adresse ou quartier…" /></label>
          <select aria-label="Filtrer les livraisons par zone" value={driverZoneFilter} onChange={(event) => setDriverZoneFilter(event.target.value)}>
            <option value="all">Toutes les zones</option>
            {driverZoneOptions.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
          </select>
          <select aria-label="Filtrer les livraisons par statut" value={driverStatusFilter} onChange={(event) => setDriverStatusFilter(event.target.value as 'all' | AppointmentStatus)}>
            <option value="all">Tous les statuts</option>
            {Object.entries(statusNames).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
          </select>
          <select aria-label="Trier les livraisons" value={driverSortOrder} onChange={(event) => setDriverSortOrder(event.target.value as typeof driverSortOrder)}>
            <option value="newest">Plus récentes</option><option value="oldest">Plus anciennes</option><option value="status">Par statut</option>
          </select>
          <button className="button secondary small" onClick={() => setDriversReloadKey((key) => key + 1)} disabled={driversLoading}><RefreshCw size={15} /> Actualiser</button>
        </div>
        <label className="admin-demo-toggle"><input type="checkbox" checked={showLocalDriverExamples} onChange={(event) => setShowLocalDriverExamples(event.target.checked)} /> Afficher les exemples de test (locaux)</label>
        {showLocalDriverExamples && <p className="admin-data-note admin-demo-note">Les lignes « TEST · SIMU » sont des exemples intégrés à cet affichage uniquement. Elles ne sont pas enregistrées et ne déclenchent aucune livraison, notification ou opération de paiement.</p>}
        {driverZoneFilter !== 'all' && <div className="admin-driver-zone-count" role="status"><strong>{new Set(driverAuditRows.map((row) => row.driverKey)).size}</strong><span>livreur(s) avec une livraison correspondante à {driverZoneFilter}{showLocalDriverExamples ? ', exemples de test inclus' : ''}.</span></div>}
        {driversLoading ? <AdminEmpty text="Chargement des affectations enregistrées…" />
          : driversError ? <div className="admin-driver-error" role="alert"><p>{driversError}</p><button className="button secondary small" onClick={() => setDriversReloadKey((key) => key + 1)}>Réessayer</button></div>
            : driverAssignments ? <DriverDeliveryAuditTable rows={driverAuditRows} expandedId={expandedDriverAuditId} onToggleDetails={(id) => setExpandedDriverAuditId((current) => current === id ? null : id)} /> : <AdminEmpty text="Chargement des affectations enregistrées…" />}
        <p className="admin-data-note">Les affectations proviennent de la relation enregistrée sur chaque demande. Les téléphones et villes ne s’affichent que s’ils sont renseignés dans le profil; aucune disponibilité ni position GPS n’est simulée.</p>
      </section>}

      {view === 'tracking' && <AdminTrackingView appointments={appointments} onOpenDetail={setSelectedDelivery} />}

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
        <AdminPeriodPanel from={periodFrom} to={periodTo} onFromChange={setPeriodFrom} onToChange={setPeriodTo} data={periodAnalytics} loading={periodLoading} loadError={periodLoadError} onExport={exportReport} />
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
      {selectedDelivery && <AdminDeliveryDetail appointment={selectedDelivery} onClose={() => setSelectedDelivery(null)} onSaved={refresh} />}
    </div>
  );
}

function AdminPeriodPanel({ from, to, onFromChange, onToChange, data, loading, loadError, onExport }: { from: string; to: string; onFromChange: (value: string) => void; onToChange: (value: string) => void; data: PeriodAnalytics | null; loading: boolean; loadError: string; onExport: () => void }) {
  const current = data?.current_period;
  const previous = data?.previous_period;
  const rows: Array<{ label: string; value: string; previousValue: string }> = current && previous ? [
    { label: 'Commandes reçues', value: String(current.total), previousValue: String(previous.total) },
    { label: 'Livrées à l’heure', value: String(current.on_time), previousValue: String(previous.on_time) },
    { label: 'Livrées en retard', value: String(current.late), previousValue: String(previous.late) },
    { label: 'Échouées', value: String(current.statuses.failed ?? 0), previousValue: String(previous.statuses.failed ?? 0) },
    { label: 'Annulées', value: String(current.statuses.cancelled ?? 0), previousValue: String(previous.statuses.cancelled ?? 0) },
    { label: 'Plaintes enregistrées', value: String(current.complaints), previousValue: String(previous.complaints) },
    { label: 'Taux de ponctualité', value: current.punctuality_rate == null ? 'Non calculable' : `${current.punctuality_rate} %`, previousValue: previous.punctuality_rate == null ? 'Non calculable' : `${previous.punctuality_rate} %` },
    { label: 'Taux d’échec', value: `${current.failure_rate} %`, previousValue: `${previous.failure_rate} %` },
    { label: 'Facturé', value: money(current.billed), previousValue: money(previous.billed) },
    { label: 'Encaissé', value: money(current.collected), previousValue: money(previous.collected) },
    { label: 'Reste dû', value: money(current.outstanding), previousValue: money(previous.outstanding) },
    { label: 'Dépenses enregistrées', value: money(current.expenses), previousValue: money(previous.expenses) },
    { label: 'Résultat estimé', value: money(current.estimated_result), previousValue: money(previous.estimated_result) },
  ] : [];
  return <section className="panel admin-panel admin-period-panel">
    <div className="admin-panel-title"><h2><CalendarDays size={19} /> Indicateurs sur une période</h2><span>{loading ? 'Actualisation…' : current ? `${current.punctuality_sample} livraison(s) avec horaire réel` : loadError ? 'Indicateurs indisponibles' : 'Chargement…'}</span></div>
    <div className="admin-period-controls"><label>Du<input type="date" value={from} max={to} onChange={(event) => onFromChange(event.target.value)} /></label><label>Au<input type="date" value={to} min={from} onChange={(event) => onToChange(event.target.value)} /></label><button type="button" className="button secondary small" onClick={onExport}><Download size={15} /> Exporter le rapport</button></div>
    {rows.length ? <div className="admin-period-summary">{rows.map((row) => <article key={row.label}><small>{row.label}</small><strong>{row.value}</strong><span>Période précédente : {row.previousValue}</span></article>)}</div> : !loading && loadError ? <p className="admin-data-note">Les indicateurs n’ont pas pu être chargés. Vérifiez la connexion aux données puis actualisez la page.</p> : <div className="admin-data-note">Chargement des indicateurs enregistrés…</div>}
    <p className="admin-data-note">La ponctualité est calculée uniquement pour les livraisons terminées avec une heure réelle enregistrée. Le résultat estimé correspond au facturé moins les dépenses; les encaissements et les sommes dues sont affichés séparément. Les factures manuelles doivent être enregistrées dans « Incidents et registres ».</p>
  </section>;
}

function AdminMetric({ icon: Icon, label, value, detail, tone = 'default' }: { icon: typeof Truck; label: string; value: string | number; detail: string; tone?: 'default' | 'success' | 'warning' | 'danger' | 'muted' }) {
  return <article className={`admin-metric-card ${tone}`}><span><Icon size={22} /></span><div><small>{label}</small><strong>{value}</strong><em>{detail}</em></div></article>;
}

function AdminPanelTitle({ icon: Icon, title, action, actionLabel, actionNode }: { icon: typeof Truck; title: string; action?: string; actionLabel?: string; actionNode?: ReactNode }) {
  return <div className="admin-panel-title"><h2><Icon size={19} />{title}</h2>{action && <Link to={action}>{actionLabel} <ArrowRight size={14} /></Link>}{actionNode}</div>;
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

function deliveryDelayLabel(delivery: Pick<DriverAuditRow, 'status' | 'parcelHandedOverAt' | 'scheduledDeadlineAt'>) {
  if (delivery.status === 'cancelled' || delivery.status === 'failed') return 'Non applicable';
  if (delivery.parcelHandedOverAt && delivery.scheduledDeadlineAt) {
    const delayMs = new Date(delivery.parcelHandedOverAt).getTime() - new Date(delivery.scheduledDeadlineAt).getTime();
    if (!Number.isFinite(delayMs)) return '—';
    if (delayMs <= 0) return 'Respecté';
    return `Retard de ${Math.ceil(delayMs / 60_000)} min`;
  }
  if (['pending', 'confirmed', 'in_progress', 'completion_requested'].includes(delivery.status)) return 'En cours';
  return '—';
}

const incidentKindLabels: Record<string, string> = {
  accident: 'Accident',
  panne: 'Panne',
  colis_endommage: 'Colis endommagé',
  damaged: 'Colis endommagé',
  client_absent: 'Client absent',
  autre: 'Autre',
  other: 'Autre',
};

function DriverDeliveryAuditTable({ rows, expandedId, onToggleDetails }: { rows: DriverAuditRow[]; expandedId: string | null; onToggleDetails: (id: string) => void }) {
  if (!rows.length) return <AdminEmpty text="Aucune livraison affectée ne correspond aux filtres." />;
  return <div className="table-wrap admin-driver-audit-wrap">
    <table className="admin-table admin-driver-audit-table">
      <thead><tr>
        <th>Livreur</th><th>Réf.</th><th>Statut et délai</th><th>Incident</th><th>Actions</th>
      </tr></thead>
      <tbody>{rows.map((delivery) => {
        const detailsOpen = expandedId === delivery.id;
        const incidentLabel = delivery.incidents.length
          ? delivery.incidents.map((incident) => incidentKindLabels[incident.kind] ?? (incident.kind || 'Incident')).join(', ')
          : 'Aucun';
        return <Fragment key={delivery.id}>
          <tr className={detailsOpen ? 'driver-audit-row-open' : ''}>
            <td className={delivery.isLocalDemo ? 'is-demo' : ''}><span className="driver-audit-cell-label">Livreur</span><strong>{delivery.driverName}</strong><small>{delivery.driverPhone ? (delivery.isLocalDemo ? delivery.driverPhone : <a href={`tel:${delivery.driverPhone}`}>{delivery.driverPhone}</a>) : 'Téléphone non renseigné'}</small></td>
            <td title={delivery.id}><span className="driver-audit-cell-label">Référence</span><strong>{delivery.reference}</strong>{delivery.isLocalDemo && <span className="admin-demo-chip">TEST</span>}</td>
            <td><span className="driver-audit-cell-label">Statut et délai</span><div className="driver-audit-status"><StatusBadge status={delivery.status} /><span>{deliveryDelayLabel(delivery)}</span></div></td>
            <td><span className="driver-audit-cell-label">Incident</span>{delivery.incidents.length ? <span className="driver-audit-has-incident">{incidentLabel}</span> : 'Aucun'}</td>
            <td><span className="driver-audit-cell-label">Informations de livraison</span><button type="button" className="admin-detail-button" aria-expanded={detailsOpen} onClick={() => onToggleDetails(delivery.id)}>{detailsOpen ? '− Détails' : '+ Détails'}</button></td>
          </tr>
          {detailsOpen && <tr className="driver-audit-details-row"><td colSpan={5}>
            <div className="driver-audit-details">
              <div><span>Livreur</span><strong>{delivery.driverName}</strong><small>{delivery.driverPhone || 'Téléphone non renseigné'}</small></div>
              <div><span>Référence et date</span><strong>{delivery.reference}</strong><small>{prettyDate(delivery.date)}</small></div>
              <div><span>Statut et délai prévu</span><strong>{statusNames[delivery.status]}</strong><small>Échéance : {beninDateTime(delivery.scheduledDeadlineAt, 'Pas encore renseignée')}</small><small>Résultat : {deliveryDelayLabel(delivery)}</small></div>
              <div className="driver-audit-detail-address"><span>Adresse de retrait</span><strong>{delivery.pickupAddressSummary || 'Pas encore renseignée'}</strong></div>
              <div className="driver-audit-detail-address"><span>Adresse de livraison</span><strong>{delivery.addressSummary || 'Pas encore renseignée'}</strong></div>
              <div><span>Récupération</span><small>Départ : {beninDateTime(delivery.pickupDepartedAt, '—')}</small><small>Arrivée : {beninDateTime(delivery.pickupArrivedAt, '—')}</small><small>Temps : {formatDurationBetween(delivery.pickupDepartedAt, delivery.pickupArrivedAt)}</small></div>
              <div><span>Livraison</span><small>Départ : {beninDateTime(delivery.deliveryDepartedAt, '—')}</small><small>Arrivée : {beninDateTime(delivery.destinationArrivedAt, '—')}</small><small>Temps : {formatDurationBetween(delivery.deliveryDepartedAt, delivery.destinationArrivedAt)}</small></div>
              <div className="driver-audit-detail-incidents"><span>Accident ou incident</span>{delivery.incidents.length ? delivery.incidents.map((incident) => <section key={incident.id}><strong>{incidentKindLabels[incident.kind] ?? incident.kind ?? 'Incident'}</strong><small>Heure : {beninDateTime(incident.occurredAt ?? incident.startedAt ?? null, '—')}</small><small>{incident.description || 'Description non renseignée.'}</small></section>) : <strong>Aucun</strong>}</div>
            </div>
          </td></tr>}
        </Fragment>;
      })}</tbody>
    </table>
  </div>;
}

function DeliveriesTable({ jobs, onStatusChange, updating, finance = false, onDetails }: { jobs: Appointment[]; onStatusChange: (id: string, status: AppointmentStatus) => void; updating: string | null; finance?: boolean; onDetails?: (job: Appointment) => void }) {
  if (!jobs.length) return <AdminEmpty text="Aucune livraison ne correspond à ces critères." />;
  return <div className="table-wrap"><table className="admin-table"><thead><tr><th>Livraison</th><th>Date et heure</th><th>Client</th><th>{finance ? 'Montant réservé' : 'Livreur'}</th><th>Destination</th><th>Statut</th><th>Action</th></tr></thead><tbody>
    {jobs.map((job) => <tr key={job.id}>
      <td><strong>#{job.id.slice(0, 8).toUpperCase()}</strong><small>{job.serviceTitle}</small></td>
      <td>{prettyDate(job.date)}<small>{job.time}</small></td>
      <td>{job.customer}</td>
      <td>{finance ? money(job.amount) : job.provider}</td>
      <td>{job.pickupContactName ? <><strong>Départ : {formatAddress(job.pickupAddress, job.pickupDistrict, job.pickupCity)}</strong><small>Remise : {job.pickupContactName} · {job.pickupContactPhone}</small><strong>Arrivée : {formatAddress(job.destinationAddress, job.destinationDistrict, job.destinationCity)}</strong><small>Réception : {job.recipientName} · {job.recipientPhone}</small><small>{packageTypeLabel(job.packageType)} · Véhicule souhaité : {transportModeLabel(job.requestedTransportMode)}</small>{job.notes && <small>Instructions : {job.notes}</small>}</> : job.address}</td>
      <td><StatusBadge status={job.status} /></td>
      <td><div className="admin-delivery-actions">
        {job.status === 'pending' && <button className="admin-confirm-button" disabled={updating === job.id} onClick={() => onStatusChange(job.id, 'confirmed')}><Check size={14} /> Valider</button>}
        {job.status === 'completion_requested' && <button className="admin-confirm-button" disabled={updating === job.id} onClick={() => onStatusChange(job.id, 'completed')}><CheckCircle2 size={14} /> Valider la livraison</button>}
        {['pending', 'confirmed'].includes(job.status) && <button className="admin-cancel-button" disabled={updating === job.id} onClick={() => onStatusChange(job.id, 'cancelled')}><XCircle size={14} /> Annuler</button>}
        {!['completed', 'failed', 'cancelled'].includes(job.status) && <button className="admin-cancel-button" disabled={updating === job.id} onClick={() => onStatusChange(job.id, 'failed')}><XCircle size={14} /> Échec</button>}
        {onDetails && <button className="admin-detail-button" type="button" onClick={() => onDetails(job)}>Dossier</button>}
        {!onDetails && ['completed', 'failed', 'cancelled'].includes(job.status) && <span className="admin-muted">—</span>}
      </div></td>
    </tr>)}
  </tbody></table></div>;
}

function AdminDeliveryDetail({ appointment, onClose, onSaved }: { appointment: Appointment; onClose: () => void; onSaved: () => Promise<void> }) {
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [vehicles, setVehicles] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [amount, setAmount] = useState(appointment.amount == null ? '' : String(appointment.amount));
  const [vehicle, setVehicle] = useState(appointment.assignedVehicle);
  const [actualStart, setActualStart] = useState(toBeninDateTimeInput(appointment.actualStartAt));
  const [actualEnd, setActualEnd] = useState(toBeninDateTimeInput(appointment.actualEndAt));
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<AdminRecord[]>(`/admin/records?appointment_id=${encodeURIComponent(appointment.id)}`),
      apiRequest<AdminRecord[]>('/admin/records?type=vehicle'),
    ]).then(([items, assets]) => { if (active) { setRecords(items); setVehicles(assets); } })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Impossible de charger le dossier de livraison.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [appointment.id]);
  const saveOperations = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await apiRequest(`/admin/appointments/${appointment.id}/operations`, { method: 'PATCH', body: JSON.stringify({
        amount: amount === '' ? null : Number(amount), assigned_vehicle: vehicle,
        actual_start_at: beninDateTimeToIso(actualStart), actual_end_at: beninDateTimeToIso(actualEnd),
      }) });
      await onSaved(); onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'La mise à jour du dossier a échoué.'); }
    finally { setSaving(false); }
  };
  const expenses = records.filter((record) => record.record_type === 'expense' || record.record_type === 'compensation')
    .reduce((total, record) => total + Number(record.data.amount ?? 0), 0);
  const invoices = records.filter((record) => record.record_type === 'invoice_payment');
  const billed = invoices.length
    ? invoices.reduce((total, record) => total + Number(record.data.billed_amount ?? 0), 0)
    : Number(appointment.amount ?? 0);
  const manuallyCollected = invoices.reduce((total, record) => total + (
    record.data.payment_method === 'mobile_money' ? 0 : Number(record.data.paid_amount ?? 0)
  ), 0);
  const collected = manuallyCollected + (appointment.payment?.status === 'paid' ? Number(appointment.payment.amount) : 0);
  const outstanding = Math.max(0, billed - collected);
  const pickupTime = actualPickupAt(appointment);
  const dropoffTime = actualDropoffAt(appointment);
  const confirmedTime = statusEventAt(appointment, 'confirmed');
  const requestedTime = statusEventAt(appointment, 'completion_requested');
  const completedTime = statusEventAt(appointment, 'completed');
  const late = isDeliveryLate(appointment);
  return <div className="admin-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="admin-delivery-detail" role="dialog" aria-modal="true" aria-labelledby="admin-delivery-detail-title">
      <div className="admin-delivery-detail-heading"><div><small>DOSSIER DE LIVRAISON</small><h2 id="admin-delivery-detail-title">#{appointment.id.slice(0, 8).toUpperCase()} · {appointment.serviceTitle}</h2></div><button type="button" onClick={onClose} aria-label="Fermer"><XCircle size={20} /></button></div>
      <div className="admin-delivery-detail-grid">
        <article>
          <h3>Client et contacts</h3>
          <p><strong>{appointment.customer}</strong><br />{appointment.customerEmail || 'E-mail non renseigné'}<br />Tél. client : {appointment.customerPhone || 'Non renseigné'}</p>
          <p>Remise au départ : {appointment.pickupContactName || 'Non renseignée'} · {appointment.pickupContactPhone || 'Téléphone non renseigné'}</p>
          <p>Réception à l’arrivée : {appointment.recipientName || 'Non renseignée'} · {appointment.recipientPhone || 'Téléphone non renseigné'}</p>
          {appointment.packageType && <p>Colis : {packageTypeLabel(appointment.packageType)}</p>}
          {appointment.requestedTransportMode && <p>Véhicule souhaité : {transportModeLabel(appointment.requestedTransportMode)}</p>}
          {appointment.notes && <p>Instructions : {appointment.notes}</p>}
        </article>
        <article>
          <h3>Livreur, trajet et GPS</h3>
          <p><strong>{appointment.providerFullName || appointment.provider}</strong> · {appointment.providerPhone || 'Téléphone non renseigné'}<br />{appointment.providerEmail || 'E-mail non renseigné'}</p>
          <p>Départ : {formatAddress(appointment.pickupAddress, appointment.pickupDistrict, appointment.pickupCity) || 'Non détaillé'}</p>
          <p>Arrivée : {formatAddress(appointment.destinationAddress, appointment.destinationDistrict, appointment.destinationCity) || appointment.address || 'Non renseignée'}</p>
          <p>Véhicule : {appointment.assignedVehicle || 'Aucun véhicule enregistré'}</p>
          <p>Dernière position GPS : {appointment.driverLocation ? `${appointment.driverLocation.latitude.toFixed(5)}, ${appointment.driverLocation.longitude.toFixed(5)} (${beninDateTime(appointment.driverLocation.updatedAt)})` : 'Non disponible (GPS non activé)'}</p>
          <p>Points de trajet GPS : {appointment.routePoints.length} point(s) enregistré(s)</p>
        </article>
        <article>
          <h3>Heures de passage réelles</h3>
          <p>Demande créée : {beninDateTime(appointment.createdAt)}</p>
          <p>Créneau prévu : {prettyDate(appointment.date)} à {appointment.time}</p>
          <p>Confirmée par livreur : {beninDateTime(confirmedTime, 'Non enregistrée')}</p>
          <p>Récupération du colis : <strong>{beninDateTime(pickupTime, 'Non encore récupéré')}</strong></p>
          <p>Demande de confirmation : {beninDateTime(requestedTime, 'Non enregistrée')}</p>
          <p>Remise / clôture : <strong>{beninDateTime(completedTime ?? dropoffTime, 'Non encore remis')}</strong></p>
          <p>Durée réelle : {formatDurationBetween(pickupTime, dropoffTime)}</p>
          <div className="admin-status-stack"><StatusBadge status={appointment.status} />{late && <span className="admin-late-badge">En retard</span>}</div>
        </article>
        <article>
          <h3>Montants réels enregistrés</h3>
          <p>Prix annoncé : <strong>{money(appointment.amount)}</strong></p>
          <p>Mobile Money : {appointment.payment ? `${money(appointment.payment.amount)} · ${appointment.payment.status} (${appointment.payment.reference})` : 'Aucun paiement Mobile Money enregistré'}</p>
          <p>Dépenses liées enregistrées : <strong>{money(expenses)}</strong></p>
          <p>Factures et paiements manuels : {records.filter((record) => record.record_type === 'invoice_payment').length || 'Aucun enregistrement'}</p>
        </article>
      </div>
      <p className="admin-data-note">Récapitulatif financier enregistré · Facturé : {money(billed)} · Encaissé : {money(collected)} · Reste dû : {money(outstanding)} · Dépenses liées : {money(expenses)}. Les paiements en attente ne sont pas comptés comme encaissés.</p>
      <p className="admin-data-note">Heure de Porto-Novo · Début réel : {beninDateTimeLabel(appointment.actualStartAt)} · Fin réelle : {beninDateTimeLabel(appointment.actualEndAt)}</p>
      {editing ? <form className="admin-delivery-operations-form" onSubmit={(event) => void saveOperations(event)}>
        <label>Prix annoncé<input type="number" min="0" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
        <label>Véhicule affecté<select value={vehicle} onChange={(event) => setVehicle(event.target.value)}><option value="">Aucun véhicule enregistré</option>{vehicles.map((record) => { const registration = String(record.data.registration ?? ''); return <option key={record.id} value={registration}>{registration} · {String(record.data.make_model ?? 'Véhicule')}</option>; })}</select></label>
        <label>Début réel<input type="datetime-local" value={actualStart} onChange={(event) => setActualStart(event.target.value)} /></label>
        <label>Fin réelle<input type="datetime-local" value={actualEnd} onChange={(event) => setActualEnd(event.target.value)} /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div><button className="button primary small" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button><button className="button secondary small" type="button" onClick={() => setEditing(false)}>Annuler</button></div>
      </form> : <button className="button secondary small admin-delivery-edit-button" type="button" onClick={() => setEditing(true)}>Modifier prix, véhicule et horaires réels</button>}
      <section className="admin-delivery-history"><h3>Historique des statuts</h3>{appointment.statusHistory.length ? appointment.statusHistory.map((item) => <div key={item.id}><StatusBadge status={item.status} /><span>{new Date(item.changedAt).toLocaleString('fr-FR')}</span><small>{item.changedByName || 'Système / compte utilisateur'}{item.note ? ` · ${item.note}` : ''}</small></div>) : <p>Aucun historique antérieur n’est disponible. Les changements futurs seront conservés.</p>}</section>
      <section className="admin-delivery-history"><h3>Incidents, plaintes et évaluations liés</h3>{loading ? <p>Chargement…</p> : records.length ? records.map((record) => <div key={record.id}><strong>{record.title}</strong><span>{record.record_type}</span><small>{Object.entries(record.data).map(([key, value]) => `${key.replaceAll('_', ' ')} : ${String(value)}`).join(' · ')}</small></div>) : <p>Aucun incident, plainte, dépense ou avis lié n’a été enregistré.</p>}</section>
    </section>
  </div>;
}

function AdminDriverAvatar({ driverId, name, hasPhoto }: { driverId: string; name: string; hasPhoto: boolean }) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toLocaleUpperCase();
  useEffect(() => {
    if (!hasPhoto) {
      setPhotoUrl(null);
      return undefined;
    }
    let active = true;
    let loadedUrl: string | null = null;
    fetchAdminDriverPhotoUrl(driverId).then((url) => {
      if (active) {
        loadedUrl = url;
        setPhotoUrl(url);
      } else if (url) URL.revokeObjectURL(url);
    }).catch(() => {
      if (active) setPhotoUrl(null);
    });
    return () => {
      active = false;
      if (loadedUrl) URL.revokeObjectURL(loadedUrl);
    };
  }, [driverId, hasPhoto]);
  return photoUrl
    ? <img className="admin-assigned-driver-avatar" src={photoUrl} alt={`Photo de ${name}`} />
    : <span className="admin-assigned-driver-avatar" aria-label={`Avatar de ${name}`}>{initials}</span>;
}
