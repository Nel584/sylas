import {
  AlertTriangle, CheckCircle2, Clock3, History, LocateFixed, MapPin, PackageCheck,
  Phone, RefreshCw, Search, Truck, XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminTrackingMap from './AdminTrackingMap';
import StatusBadge from './StatusBadge';
import { apiRequest, mapAdminTrackingOverview } from '../lib/api';
import { money, packageTypeLabel, prettyDate } from '../lib/format';
import {
  activeDeliveryStatuses,
  actualDropoffAt,
  actualPickupAt,
  beninDateTime,
  destinationAddressLabel,
  formatDurationBetween,
  inProgressDeliveryStatuses,
  isDeliveryLate,
  pickupAddressLabel,
  terminalDeliveryStatuses,
} from '../lib/trackingUtils';
import type { AdminTrackingDriver, Appointment, AppointmentStatus } from '../lib/types';
import { useApp } from '../lib/useApp';

interface AdminTrackingViewProps {
  appointments: Appointment[];
  onOpenDetail: (appointment: Appointment) => void;
}

export default function AdminTrackingView({ appointments, onOpenDetail }: AdminTrackingViewProps) {
  const { latestDriverLocation, refreshData } = useApp();
  const [trackingDeliveries, setTrackingDeliveries] = useState<Appointment[] | null>(null);
  const [drivers, setDrivers] = useState<AdminTrackingDriver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [activeStatusFilter, setActiveStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [onlyLateActive, setOnlyLateActive] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | 'completed' | 'failed' | 'cancelled'>('all');
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);

  const loadTracking = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const raw = await apiRequest<Record<string, unknown>>('/admin/tracking');
      const overview = mapAdminTrackingOverview(raw);
      setTrackingDeliveries(overview.deliveries);
      setDrivers(overview.drivers);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de charger les données de suivi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTracking();
  }, [loadTracking]);

  useEffect(() => {
    if (!latestDriverLocation) return;
    setDrivers((current) => current.map((driver) => driver.id === latestDriverLocation.providerId
      ? {
          ...driver,
          location: {
            latitude: latestDriverLocation.latitude,
            longitude: latestDriverLocation.longitude,
            accuracyM: latestDriverLocation.accuracyM,
            updatedAt: latestDriverLocation.updatedAt,
          },
        }
      : driver));
    setTrackingDeliveries((current) => current ? current.map((job) => job.providerId === latestDriverLocation.providerId
      ? {
          ...job,
          driverLocation: {
            latitude: latestDriverLocation.latitude,
            longitude: latestDriverLocation.longitude,
            accuracyM: latestDriverLocation.accuracyM,
            updatedAt: latestDriverLocation.updatedAt,
          },
          routePoints: job.status === 'in_progress'
            ? [...job.routePoints, {
                latitude: latestDriverLocation.latitude,
                longitude: latestDriverLocation.longitude,
                accuracyM: latestDriverLocation.accuracyM,
                recordedAt: latestDriverLocation.updatedAt,
              }]
            : job.routePoints,
        }
      : job) : current);
  }, [latestDriverLocation]);

  const deliveries = useMemo(() => {
    const base = trackingDeliveries ?? appointments;
    if (!trackingDeliveries) return base;
    const contextById = new Map(appointments.map((item) => [item.id, item]));
    return base.map((item) => {
      const fresh = contextById.get(item.id);
      if (!fresh) return item;
      return {
        ...item,
        status: fresh.status,
        actualStartAt: fresh.actualStartAt ?? item.actualStartAt,
        actualEndAt: fresh.actualEndAt ?? item.actualEndAt,
        assignedVehicle: fresh.assignedVehicle || item.assignedVehicle,
        amount: fresh.amount ?? item.amount,
        statusHistory: fresh.statusHistory.length >= item.statusHistory.length ? fresh.statusHistory : item.statusHistory,
        driverLocation: fresh.driverLocation ?? item.driverLocation,
        routePoints: fresh.routePoints.length >= item.routePoints.length ? fresh.routePoints : item.routePoints,
      };
    });
  }, [appointments, trackingDeliveries]);

  const driverPhoneMap = useMemo(
    () => new Map(drivers.map((driver) => [driver.id, driver.phone])),
    [drivers],
  );
  const driverLocationMap = useMemo(
    () => new Map(drivers.map((driver) => [driver.id, driver.location])),
    [drivers],
  );

  const enrichedDeliveries = useMemo(
    () => deliveries.map((job) => ({
      ...job,
      providerPhone: job.providerPhone ?? driverPhoneMap.get(job.providerId) ?? null,
      driverLocation: job.driverLocation ?? driverLocationMap.get(job.providerId) ?? null,
    })),
    [deliveries, driverLocationMap, driverPhoneMap],
  );

  const activeDeliveries = useMemo(
    () => enrichedDeliveries.filter((job) => activeDeliveryStatuses.includes(job.status)),
    [enrichedDeliveries],
  );
  const inProgressDeliveries = useMemo(
    () => enrichedDeliveries.filter((job) => inProgressDeliveryStatuses.includes(job.status)),
    [enrichedDeliveries],
  );
  const completedDeliveries = useMemo(
    () => enrichedDeliveries.filter((job) => job.status === 'completed'),
    [enrichedDeliveries],
  );
  const failedDeliveries = useMemo(
    () => enrichedDeliveries.filter((job) => job.status === 'failed'),
    [enrichedDeliveries],
  );
  const lateDeliveries = useMemo(
    () => enrichedDeliveries.filter((job) => isDeliveryLate(job)),
    [enrichedDeliveries],
  );
  const lateActiveCount = useMemo(
    () => activeDeliveries.filter((job) => isDeliveryLate(job)).length,
    [activeDeliveries],
  );
  const lateCompletedCount = useMemo(
    () => completedDeliveries.filter((job) => job.isLate === true).length,
    [completedDeliveries],
  );

  const visibleActiveDeliveries = useMemo(() => {
    const query = activeSearch.trim().toLocaleLowerCase();
    return activeDeliveries.filter((job) => {
      if (activeStatusFilter !== 'all' && job.status !== activeStatusFilter) return false;
      if (onlyLateActive && !isDeliveryLate(job)) return false;
      if (!query) return true;
      const haystack = [
        job.id,
        job.serviceTitle,
        job.providerFullName,
        job.provider,
        job.providerPhone ?? '',
        job.customer,
        pickupAddressLabel(job),
        destinationAddressLabel(job),
      ].join(' ').toLocaleLowerCase();
      return haystack.includes(query);
    });
  }, [activeDeliveries, activeSearch, activeStatusFilter, onlyLateActive]);

  const pastDeliveries = useMemo(
    () => enrichedDeliveries.filter((job) => terminalDeliveryStatuses.includes(job.status)),
    [enrichedDeliveries],
  );

  const visiblePastDeliveries = useMemo(() => {
    const query = historySearch.trim().toLocaleLowerCase();
    return pastDeliveries.filter((job) => {
      if (historyStatusFilter !== 'all' && job.status !== historyStatusFilter) return false;
      if (!query) return true;
      const haystack = [
        job.id,
        job.serviceTitle,
        job.providerFullName,
        job.provider,
        job.providerPhone ?? '',
        job.customer,
        pickupAddressLabel(job),
        destinationAddressLabel(job),
      ].join(' ').toLocaleLowerCase();
      return haystack.includes(query);
    });
  }, [historySearch, historyStatusFilter, pastDeliveries]);

  const selectedDelivery = useMemo(
    () => enrichedDeliveries.find((job) => job.id === selectedDeliveryId) ?? null,
    [enrichedDeliveries, selectedDeliveryId],
  );

  const handleRefresh = async () => {
    await Promise.all([loadTracking(), refreshData()]);
  };

  const focusDeliveryOnMap = (job: Appointment) => {
    setSelectedDeliveryId(job.id);
    setSelectedDriverId(job.providerId);
  };

  const selectDriverOnMap = (driverId: string) => {
    setSelectedDriverId(driverId);
    const matching = activeDeliveries.find((job) => job.providerId === driverId && job.status === 'in_progress')
      ?? activeDeliveries.find((job) => job.providerId === driverId)
      ?? null;
    setSelectedDeliveryId(matching?.id ?? null);
  };

  return (
    <div className="admin-tracking-ops">
      {/* 1. Tableau de bord récapitulatif */}
      <section className="admin-metric-grid admin-tracking-summary" aria-label="Indicateurs de suivi des livraisons">
        <button
          type="button"
          className={`admin-metric-card warning admin-metric-filter ${!onlyLateActive && activeStatusFilter === 'in_progress' ? 'selected' : ''}`}
          onClick={() => {
            setOnlyLateActive(false);
            setActiveStatusFilter((current) => current === 'in_progress' ? 'all' : 'in_progress');
          }}
        >
          <span><Truck size={22} /></span>
          <div>
            <small>Livraisons en cours</small>
            <strong>{inProgressDeliveries.length}</strong>
            <em>{activeDeliveries.filter((job) => job.status === 'in_progress').length} en transit · {activeDeliveries.filter((job) => job.status === 'pending').length} en attente</em>
          </div>
        </button>

        <button
          type="button"
          className={`admin-metric-card success admin-metric-filter ${historyStatusFilter === 'completed' ? 'selected' : ''}`}
          onClick={() => setHistoryStatusFilter((current) => current === 'completed' ? 'all' : 'completed')}
        >
          <span><CheckCircle2 size={22} /></span>
          <div>
            <small>Livraisons terminées</small>
            <strong>{completedDeliveries.length}</strong>
            <em>Cliquer pour filtrer l’historique</em>
          </div>
        </button>

        <button
          type="button"
          className={`admin-metric-card warning admin-metric-filter ${onlyLateActive ? 'selected' : ''}`}
          onClick={() => {
            setActiveStatusFilter('all');
            setOnlyLateActive((value) => !value);
          }}
        >
          <span><AlertTriangle size={22} /></span>
          <div>
            <small>Livraisons en retard</small>
            <strong>{lateDeliveries.length}</strong>
            <em>{lateActiveCount} active(s) dépassée(s) · {lateCompletedCount} terminée(s)</em>
          </div>
        </button>

        <button
          type="button"
          className={`admin-metric-card danger admin-metric-filter ${historyStatusFilter === 'failed' ? 'selected' : ''}`}
          onClick={() => setHistoryStatusFilter((current) => current === 'failed' ? 'all' : 'failed')}
        >
          <span><XCircle size={22} /></span>
          <div>
            <small>Livraisons échouées</small>
            <strong>{failedDeliveries.length}</strong>
            <em>Cliquer pour filtrer les échecs</em>
          </div>
        </button>
      </section>

      {error && <div className="auth-error" role="alert">{error}</div>}

      {/* 2. Carte interactive */}
      <AdminTrackingMap
        drivers={drivers}
        activeDeliveries={activeDeliveries}
        selectedDelivery={selectedDelivery}
        selectedDriverId={selectedDriverId}
        onSelectDriver={selectDriverOnMap}
        onOpenDeliveryDetail={onOpenDetail}
      />

      {/* 3. Liste des livraisons en cours */}
      <section className="panel admin-panel">
        <div className="admin-panel-title">
          <h2><Clock3 size={19} /> Livraisons en cours et à suivre ({visibleActiveDeliveries.length})</h2>
          <button type="button" className="button secondary small" onClick={() => void handleRefresh()} disabled={loading}>
            <RefreshCw size={15} /> {loading ? 'Actualisation…' : 'Actualiser'}
          </button>
        </div>

        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={17} />
            <input
              value={activeSearch}
              onChange={(event) => setActiveSearch(event.target.value)}
              placeholder="Rechercher référence, livreur, téléphone, quartier…"
            />
          </label>
          <select
            aria-label="Filtrer les livraisons en cours par statut"
            value={activeStatusFilter}
            onChange={(event) => setActiveStatusFilter(event.target.value as 'all' | AppointmentStatus)}
          >
            <option value="all">Tous les statuts actifs ({activeDeliveries.length})</option>
            <option value="pending">En attente</option>
            <option value="confirmed">Confirmée</option>
            <option value="in_progress">En cours de transit</option>
            <option value="completion_requested">À confirmer</option>
          </select>
          <label className="checkbox-line admin-late-toggle">
            <input
              type="checkbox"
              checked={onlyLateActive}
              onChange={(event) => setOnlyLateActive(event.target.checked)}
            />
            En retard uniquement
          </label>
        </div>

        {visibleActiveDeliveries.length === 0 ? (
          <div className="admin-empty">
            <PackageCheck size={24} />
            <span>
              {activeDeliveries.length === 0
                ? 'Aucune livraison active pour le moment.'
                : 'Aucune livraison en cours ne correspond à vos filtres.'}
            </span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="admin-table admin-tracking-table">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Livreur &amp; téléphone</th>
                  <th>Statut</th>
                  <th>Récupération</th>
                  <th>Destination</th>
                  <th>Position GPS connue</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleActiveDeliveries.map((job) => {
                  const pickedUpAt = actualPickupAt(job);
                  const droppedOffAt = actualDropoffAt(job);
                  const late = isDeliveryLate(job);
                  const isFocused = selectedDeliveryId === job.id;
                  return (
                    <tr
                      key={job.id}
                      className={isFocused ? 'selected' : ''}
                      onClick={() => onOpenDetail(job)}
                    >
                      <td>
                        <strong>#{job.id.slice(0, 8).toUpperCase()}</strong>
                        <small>{job.serviceTitle}</small>
                        <small>Client : {job.customer}</small>
                        {job.packageType && <small>{packageTypeLabel(job.packageType)}</small>}
                      </td>
                      <td>
                        <strong>{job.providerFullName || job.provider}</strong>
                        <small className="admin-phone-line">
                          <Phone size={12} />{' '}
                          {job.providerPhone ? (
                            <a href={`tel:${job.providerPhone}`} onClick={(event) => event.stopPropagation()}>
                              {job.providerPhone}
                            </a>
                          ) : 'Non renseigné'}
                        </small>
                        {job.assignedVehicle && <small>Véhicule : {job.assignedVehicle}</small>}
                      </td>
                      <td>
                        <div className="admin-status-stack">
                          <StatusBadge status={job.status} />
                          {late && <span className="admin-late-badge">En retard</span>}
                          <small>Prévu : {prettyDate(job.date)} · {job.time}</small>
                        </div>
                      </td>
                      <td>
                        <strong>{pickupAddressLabel(job)}</strong>
                        <small>Récupération : {beninDateTime(pickedUpAt, 'Non encore récupéré')}</small>
                      </td>
                      <td>
                        <strong>{destinationAddressLabel(job)}</strong>
                        <small>Remise : {beninDateTime(droppedOffAt, 'Non encore remis')}</small>
                      </td>
                      <td>
                        {job.driverLocation ? (
                          <div className="admin-gps-cell live">
                            <strong>
                              <LocateFixed size={12} /> {job.driverLocation.latitude.toFixed(5)}, {job.driverLocation.longitude.toFixed(5)}
                            </strong>
                            <small>MAJ : {beninDateTime(job.driverLocation.updatedAt)}</small>
                            {job.driverLocation.accuracyM != null && <small>Précision ±{job.driverLocation.accuracyM} m</small>}
                          </div>
                        ) : (
                          <div className="admin-gps-cell off">
                            <strong>Non disponible</strong>
                            <small>GPS livreur non activé</small>
                          </div>
                        )}
                      </td>
                      <td onClick={(event) => event.stopPropagation()}>
                        <div className="admin-delivery-actions">
                          <button
                            type="button"
                            className="admin-detail-button"
                            onClick={() => onOpenDetail(job)}
                          >
                            Fiche détaillée
                          </button>
                          <button
                            type="button"
                            className="admin-confirm-button"
                            onClick={() => focusDeliveryOnMap(job)}
                          >
                            <MapPin size={12} /> Carte
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 5. Historique des livraisons passées */}
      <section className="panel admin-panel">
        <div className="admin-panel-title">
          <h2><History size={19} /> Historique des livraisons passées ({visiblePastDeliveries.length})</h2>
        </div>

        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={17} />
            <input
              value={historySearch}
              onChange={(event) => setHistorySearch(event.target.value)}
              placeholder="Rechercher dans l’historique (réf., livreur, client, quartier)…"
            />
          </label>
          <select
            aria-label="Filtrer l’historique par statut final"
            value={historyStatusFilter}
            onChange={(event) => setHistoryStatusFilter(event.target.value as 'all' | 'completed' | 'failed' | 'cancelled')}
          >
            <option value="all">Tous les statuts finaux ({pastDeliveries.length})</option>
            <option value="completed">Livrées ({completedDeliveries.length})</option>
            <option value="failed">Échouées ({failedDeliveries.length})</option>
            <option value="cancelled">Annulées ({pastDeliveries.filter((item) => item.status === 'cancelled').length})</option>
          </select>
        </div>

        {visiblePastDeliveries.length === 0 ? (
          <div className="admin-empty">
            <History size={24} />
            <span>Aucune livraison clôturée ne correspond à ces critères.</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="admin-table admin-tracking-table">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Client &amp; livreur</th>
                  <th>Trajet</th>
                  <th>Récupération &amp; remise réelles</th>
                  <th>Ponctualité &amp; montant</th>
                  <th>Statut final</th>
                  <th>Fiche</th>
                </tr>
              </thead>
              <tbody>
                {visiblePastDeliveries.map((job) => {
                  const pickedUpAt = actualPickupAt(job);
                  const droppedOffAt = actualDropoffAt(job);
                  const durationLabel = formatDurationBetween(pickedUpAt, droppedOffAt);
                  return (
                    <tr key={job.id} onClick={() => onOpenDetail(job)}>
                      <td>
                        <strong>#{job.id.slice(0, 8).toUpperCase()}</strong>
                        <small>{prettyDate(job.date)} · {job.time}</small>
                        <small>{job.serviceTitle}</small>
                      </td>
                      <td>
                        <strong>{job.customer}</strong>
                        <small>Livreur : {job.providerFullName || job.provider}</small>
                        <small>{job.providerPhone || 'Téléphone non renseigné'}</small>
                      </td>
                      <td>
                        <strong>Départ : {pickupAddressLabel(job)}</strong>
                        <small>Arrivée : {destinationAddressLabel(job)}</small>
                      </td>
                      <td>
                        <small>Récupéré : {beninDateTime(pickedUpAt, 'Non enregistré')}</small>
                        <small>Remis : {beninDateTime(droppedOffAt, 'Non enregistré')}</small>
                        <small>Durée : {durationLabel}</small>
                      </td>
                      <td>
                        <strong>{money(job.amount)}</strong>
                        <small>
                          {job.status === 'completed'
                            ? job.isLate === true
                              ? 'Terminée en retard'
                              : job.isLate === false
                                ? 'À l’heure'
                                : 'Ponctualité non mesurée'
                            : 'Clôturée'}
                        </small>
                      </td>
                      <td>
                        <div className="admin-status-stack">
                          <StatusBadge status={job.status} />
                          {job.isLate === true && <span className="admin-late-badge">En retard</span>}
                        </div>
                      </td>
                      <td onClick={(event) => event.stopPropagation()}>
                        <button
                          type="button"
                          className="admin-detail-button"
                          onClick={() => onOpenDetail(job)}
                        >
                          Consulter
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
