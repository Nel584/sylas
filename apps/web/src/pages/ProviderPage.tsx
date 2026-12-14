import { ArrowRight, BadgeCheck, Bike, CalendarDays, Car, Check, Clock3, DollarSign, LifeBuoy, LocateFixed, MapPin, PackageCheck, Plus, Save, Search, Settings, ShieldCheck, Star, Upload, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import BrandName from '../components/BrandName';
import AccountInfoForm, { EditAccountInfoButton } from '../components/AccountInfoForm';
import StatusBadge from '../components/StatusBadge';
import { apiRequest, mapCourierProfile, mapWithdrawalRequest } from '../lib/api';
import { useApp } from '../lib/useApp';
import { supportEmail } from '../lib/contactInfo';
import { formatAddress, money, packageTypeLabel, prettyDate, transportModeLabel } from '../lib/format';
import type { Appointment, AppointmentStatus, CourierDocumentKind, CourierProfile, CourierTransport, DriverLocation, WithdrawalRequest } from '../lib/types';

const emptyService = {
  category: 'cleaning',
  title: '',
  description: '',
  city: 'Cotonou',
  price: 1000,
  price_unit: 'course',
  duration_minutes: 60,
  image_url: '',
};

const activeStatuses: AppointmentStatus[] = ['confirmed', 'in_progress', 'completion_requested'];

const viewCopy = {
  dashboard: { title: 'Bonjour', subtitle: <>Prêt à livrer et à gagner avec <BrandName /> ?</> },
  courses: { title: 'Mes courses', subtitle: 'Consultez les nouvelles demandes et prenez-les en charge.' },
  livraisons: { title: 'Mes livraisons', subtitle: 'Suivez les courses que vous avez acceptées.' },
  revenus: { title: 'Mes revenus', subtitle: 'Consultez la valeur de vos prestations terminées.' },
  historique: { title: 'Mon historique', subtitle: 'Retrouvez les courses clôturées et leur statut.' },
  profil: { title: 'Mon profil', subtitle: <>Renseignez vos informations et vos justificatifs de livreur <BrandName />.</> },
  parametres: { title: 'Paramètres', subtitle: 'Consultez les informations et options de votre espace.' },
  aide: { title: 'Centre d’aide et support', subtitle: 'Retrouvez des réponses et contactez notre équipe.' },
} as const;

type ProviderView = keyof typeof viewCopy;

export default function ProviderPage() {
  const { pathname } = useLocation();
  const view = (pathname.split('/').filter(Boolean).pop() || 'dashboard') as ProviderView;
  const currentView: ProviderView = view in viewCopy ? view : 'dashboard';
  const { user, appointments, providerServices, categories, loading, updateAppointment, recordDeliveryEvent, reportDeliveryIncident, createService, showToast } = useApp();
  const [updating, setUpdating] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [serviceForm, setServiceForm] = useState(emptyService);
  const [savingService, setSavingService] = useState(false);
  const [courseSearch, setCourseSearch] = useState('');
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [earnings, setEarnings] = useState<{ completedTotal: number; availableBalance: number } | null>(null);
  const [withdrawalLoading, setWithdrawalLoading] = useState(true);
  const [withdrawalReloadKey, setWithdrawalReloadKey] = useState(0);
  const [showWithdrawalForm, setShowWithdrawalForm] = useState(false);
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalPhone, setWithdrawalPhone] = useState(user?.phone ?? '');
  const [savingWithdrawal, setSavingWithdrawal] = useState(false);
  const [gpsSharing, setGpsSharing] = useState(false);
  const [gpsLocation, setGpsLocation] = useState<DriverLocation | null>(null);
  const [transportModes, setTransportModes] = useState<CourierTransport[]>([]);
  const [gpsError, setGpsError] = useState('');
  const [editingAccountInfo, setEditingAccountInfo] = useState(false);
  const gpsWatchIdRef = useRef<number | null>(null);
  const lastGpsSentAtRef = useRef(0);
  const userId = user?.id;
  const userPhone = user?.phone;

  useEffect(() => {
    if (userId) setWithdrawalPhone(userPhone ?? '');
  }, [userId, userPhone]);

  useEffect(() => {
    if (!userId) return undefined;
    setWithdrawalLoading(true);
    setError('');
    let active = true;
    const loadWithdrawals = async () => {
      try {
        const result = await apiRequest<{
          requests: Array<Record<string, unknown>>;
          completed_total: number | string;
          available_balance: number | string;
        }>('/withdrawals');
        if (active) {
          setWithdrawals(result.requests.map(mapWithdrawalRequest));
          setEarnings({
            completedTotal: Number(result.completed_total),
            availableBalance: Number(result.available_balance),
          });
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Impossible de charger les demandes de retrait.');
      } finally {
        if (active) setWithdrawalLoading(false);
      }
    };
    void loadWithdrawals();
    return () => { active = false; };
  }, [userId, withdrawalReloadKey]);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    apiRequest<Record<string, unknown>>('/provider/profile')
      .then((raw) => {
        if (!active) return;
        const mapped = mapCourierProfile(raw);
        setTransportModes(mapped.transportModes);
        if (mapped.location) setGpsLocation(mapped.location);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      if (gpsWatchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
    };
  }, [userId]);

  if (!user) return null;

  const stopGpsSharing = () => {
    if (gpsWatchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    setGpsSharing(false);
  };

  const toggleGpsSharing = () => {
    if (gpsSharing) {
      stopGpsSharing();
      return;
    }
    if (!('geolocation' in navigator)) {
      setGpsError('La géolocalisation n’est pas prise en charge par ce navigateur.');
      return;
    }
    setGpsError('');
    setGpsSharing(true);
    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const nowMs = Date.now();
        if (nowMs - lastGpsSentAtRef.current < 5000) return;
        lastGpsSentAtRef.current = nowMs;
        const latitude = Number(position.coords.latitude.toFixed(6));
        const longitude = Number(position.coords.longitude.toFixed(6));
        const accuracyM = Number.isFinite(position.coords.accuracy) ? Math.round(position.coords.accuracy) : null;
        void apiRequest<Record<string, unknown>>('/provider/location', {
          method: 'POST',
          body: JSON.stringify({ latitude, longitude, accuracy_m: accuracyM }),
        })
          .then((saved) => {
            setGpsLocation({
              latitude: Number(saved.latitude ?? latitude),
              longitude: Number(saved.longitude ?? longitude),
              accuracyM: saved.accuracy_m == null ? accuracyM : Number(saved.accuracy_m),
              updatedAt: String(saved.updated_at ?? new Date().toISOString()),
            });
          })
          .catch((reason) => {
            setGpsError(reason instanceof Error ? reason.message : 'Impossible de transmettre la position GPS.');
          });
      },
      (geoError) => {
        setGpsError(
          geoError.code === geoError.PERMISSION_DENIED
            ? 'Autorisation GPS refusée par le navigateur.'
            : 'Position GPS indisponible pour le moment.',
        );
        stopGpsSharing();
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 },
    );
  };

  const pendingJobs = appointments.filter((item) => item.status === 'pending');
  const activeJobs = appointments.filter((item) => activeStatuses.includes(item.status));
  const completedJobs = appointments.filter((item) => item.status === 'completed');
  const historyJobs = appointments.filter((item) => ['completed', 'cancelled'].includes(item.status))
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  const totalRevenue = earnings?.completedTotal ?? completedJobs.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const availableBalance = earnings?.availableBalance ?? 0;
  const reviewCount = Math.max(0, ...providerServices.map((service) => service.reviews));
  const now = new Date();
  const monthRevenue = completedJobs
    .filter((job) => job.date.slice(0, 7) === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
    .reduce((sum, job) => sum + (job.amount ?? 0), 0);
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const todayRevenue = completedJobs
    .filter((job) => job.date === todayKey)
    .reduce((sum, job) => sum + (job.amount ?? 0), 0);
  const recentDailyRevenue = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index));
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return {
      dateKey,
      amount: completedJobs.filter((job) => job.date === dateKey).reduce((sum, job) => sum + (job.amount ?? 0), 0),
    };
  });
  const recentRevenue = recentDailyRevenue.reduce((sum, day) => sum + day.amount, 0);
  const maxDailyRevenue = Math.max(1, ...recentDailyRevenue.map((day) => day.amount));
  const visiblePendingJobs = pendingJobs.filter((job) =>
    `${job.serviceTitle} ${job.customer} ${job.address}`.toLocaleLowerCase().includes(courseSearch.toLocaleLowerCase()),
  );
  const averageRating = providerServices.length
    ? providerServices.reduce((sum, service) => sum + service.rating, 0) / providerServices.length
    : 0;
  const pageCopy = viewCopy[currentView];

  const transition = async (id: string, status: AppointmentStatus, transportMode?: CourierTransport) => {
    setUpdating(id);
    setError('');
    try {
      await updateAppointment(id, status, transportMode);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La mise à jour de la course a échoué.');
    } finally {
      setUpdating(null);
    }
  };

  const recordEvent = async (id: string, event: 'pickup_arrival' | 'parcel_collected' | 'delivery_departure' | 'destination_arrival') => {
    setUpdating(id);
    setError('');
    try {
      await recordDeliveryEvent(id, event);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer cette étape.');
    } finally {
      setUpdating(null);
    }
  };

  const reportIncident = async (id: string, kind: 'accident' | 'panne' | 'colis_endommage' | 'client_absent' | 'autre', description: string) => {
    setUpdating(id);
    setError('');
    try {
      await reportDeliveryIncident(id, kind, description);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de transmettre l’incident.');
      throw reason;
    } finally {
      setUpdating(null);
    }
  };

  const submitService = async (event: FormEvent) => {
    event.preventDefault();
    setSavingService(true);
    setError('');
    try {
      await createService(serviceForm);
      setServiceForm({ ...emptyService, city: user.city || 'Cotonou', category: categories[0]?.id ?? 'cleaning' });
      setShowServiceForm(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La publication du service a échoué.');
    } finally {
      setSavingService(false);
    }
  };

  const submitWithdrawal = async (event: FormEvent) => {
    event.preventDefault();
    setSavingWithdrawal(true);
    setError('');
    try {
      const raw = await apiRequest<Record<string, unknown>>('/withdrawals', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(withdrawalAmount), payout_phone: withdrawalPhone }),
      });
      setWithdrawals((current) => [mapWithdrawalRequest(raw), ...current]);
      setEarnings((current) => current ? { ...current, availableBalance: Math.max(0, current.availableBalance - Number(withdrawalAmount)) } : current);
      setWithdrawalAmount('');
      setShowWithdrawalForm(false);
      showToast('Votre demande a été envoyée à l’administration pour traitement.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La demande de retrait a échoué.');
    } finally {
      setSavingWithdrawal(false);
    }
  };

  return (
    <div className={`dashboard-page provider-page provider-view-${currentView}`}>
      <section className={`provider-page-hero provider-page-hero-${currentView}`}>
        <div>
          <span className="eyebrow">Espace livreur <BrandName /></span>
          <h1>{currentView === 'dashboard' ? `${pageCopy.title} ${user.name} !` : pageCopy.title}</h1>
          <p>{pageCopy.subtitle}</p>
          {currentView === 'dashboard' && <Link className="provider-hero-cta" to="/app/provider/courses"><span><Check size={17} /></span>Ensemble, allons plus loin !</Link>}
          {currentView === 'dashboard' && <Link className="provider-profile-cta" to="/app/provider/profil"><UserRound size={16} /> Renseigner mon profil et mes justificatifs</Link>}
        </div>
        <img src="/images/sylas-home-courier.png" alt="Livreur Sylas prêt à effectuer une livraison" />
      </section>

      {error && <div className="auth-error" role="alert">{error}</div>}

      {currentView === 'dashboard' && (
        <>
          <div className="provider-metric-grid">
            <Metric icon={Bike} label="Courses disponibles" value={pendingJobs.length} detail="Demandes à accepter" to="/app/provider/courses" />
            <Metric icon={PackageCheck} label="Livraisons en cours" value={activeJobs.length} detail="Courses acceptées" to="/app/provider/livraisons" />
            <Metric icon={DollarSign} label="Mes revenus (aujourd’hui)" value={money(todayRevenue)} detail="Livraisons terminées aujourd’hui" to="/app/provider/revenus" />
            <Metric icon={Star} label="Note de performance" value={reviewCount ? `${averageRating.toFixed(1)} / 5` : '—'} detail={reviewCount ? `${reviewCount} avis client${reviewCount === 1 ? '' : 's'}` : 'Aucun avis pour le moment'} />
          </div>

          <div className="provider-dashboard-grid">
            <section className="panel provider-list-panel">
              <PanelTitle icon={Bike} title="Courses disponibles" action="/app/provider/courses" actionLabel="Voir toutes les courses" />
              {pendingJobs.length ? <div className="provider-job-stack">{pendingJobs.slice(0, 3).map((job) => <ProviderJobCard key={job.id} job={job} updating={updating === job.id} onTransition={transition} onRecordEvent={recordEvent} onReportIncident={reportIncident} transportModes={transportModes} compact />)}</div> : <EmptyState title="Aucune nouvelle course" text="Les demandes qui vous sont attribuées apparaîtront ici." />}
            </section>
            <div className="provider-dashboard-side">
              <section className="panel provider-location-card">
                <PanelTitle icon={MapPin} title="Ma position" />
                <div className="provider-location-map"><span><MapPin size={20} /></span><strong>{user.city || 'Ville non renseignée'}</strong></div>
                <small>
                  {gpsLocation
                    ? `Position GPS réelle : ${gpsLocation.latitude.toFixed(5)}, ${gpsLocation.longitude.toFixed(5)} · mise à jour ${new Date(gpsLocation.updatedAt).toLocaleTimeString('fr-FR', { timeZone: 'Africa/Porto-Novo', hour: '2-digit', minute: '2-digit' })}`
                    : 'Ville indiquée dans les informations de votre compte · position GPS non activée'}
                </small>
                <button type="button" className={`button ${gpsSharing ? 'danger' : 'secondary'} small provider-gps-toggle`} onClick={toggleGpsSharing}>
                  <LocateFixed size={15} /> {gpsSharing ? 'Arrêter le partage GPS' : 'Partager ma position GPS réelle'}
                </button>
                {gpsError && <small className="provider-gps-error" role="alert">{gpsError}</small>}
              </section>
              <section className="panel provider-list-panel">
                <PanelTitle icon={PackageCheck} title="Livraison en cours" action="/app/provider/livraisons" actionLabel="Voir mes livraisons" />
                {activeJobs.length ? <div className="provider-job-stack">{activeJobs.slice(0, 2).map((job) => <ProviderJobCard key={job.id} job={job} updating={updating === job.id} onTransition={transition} onRecordEvent={recordEvent} onReportIncident={reportIncident} transportModes={transportModes} compact />)}</div> : <EmptyState title="Aucune livraison en cours" text="Vos courses acceptées s’afficheront ici." />}
              </section>
            </div>
          </div>

          <div className="provider-dashboard-grid">
            <section className="panel provider-list-panel">
              <PanelTitle icon={DollarSign} title="Mes gains du mois" action="/app/provider/revenus" actionLabel="Voir mes revenus" />
              <div className="provider-revenue-summary"><strong>{money(monthRevenue)}</strong><span>Revenus du mois · {money(totalRevenue)} au total</span><Link className="button secondary small" to="/app/provider/revenus">Demander un retrait</Link></div>
              <div className="provider-revenue-bars" role="img" aria-label={`Revenus des sept derniers jours : ${money(recentRevenue)}`}>{recentDailyRevenue.map((day) => <i key={day.dateKey} style={{ height: `${Math.max(8, day.amount / maxDailyRevenue * 100)}%` }} title={`${day.dateKey} : ${money(day.amount)}`} />)}</div>
            </section>
            <section className="panel provider-list-panel">
              <PanelTitle icon={Clock3} title="Activité récente" action="/app/provider/historique" actionLabel="Tout voir" />
              {historyJobs.slice(0, 3).length ? <div className="provider-recent-list">{historyJobs.slice(0, 3).map((job) => <HistoryRow key={job.id} job={job} />)}</div> : <EmptyState title="Pas encore d’historique" text="Les courses terminées ou annulées apparaîtront ici." />}
            </section>
          </div>

          <section className="panel provider-services-panel" id="services">
            <PanelTitle icon={BadgeCheck} title="Mes services" action="/app/provider/profil" actionLabel="Voir mon profil" />
            <div className="provider-services-grid">
              {providerServices.map((service) => <article className="provider-service-tile" key={service.id}>
                <img src={service.image} alt="" />
                <div><strong>{service.title}</strong><span>{service.categoryName} · {service.city}</span></div>
                <b>{money(service.price)}</b>
              </article>)}
              {!providerServices.length && <EmptyState title="Aucun service publié" text="Ajoutez un service pour recevoir des demandes dans votre espace." />}
            </div>
            <button className="button secondary provider-add-service" onClick={() => setShowServiceForm((value) => !value)}>{showServiceForm ? <X size={17} /> : <Plus size={17} />}{showServiceForm ? 'Fermer le formulaire' : 'Ajouter un service'}</button>
            {showServiceForm && <form className="provider-service-form sylas-provider-form" onSubmit={(event) => void submitService(event)}>
              <label>Nom du service<input required minLength={3} value={serviceForm.title} onChange={(event) => setServiceForm({ ...serviceForm, title: event.target.value })} /></label>
              <label>Catégorie<select value={serviceForm.category} onChange={(event) => setServiceForm({ ...serviceForm, category: event.target.value })}>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
              <label>Ville<input required value={serviceForm.city} onChange={(event) => setServiceForm({ ...serviceForm, city: event.target.value })} /></label>
              <label>Prix en FCFA<input required type="number" min="1" value={serviceForm.price} onChange={(event) => setServiceForm({ ...serviceForm, price: Number(event.target.value) })} /></label>
              <label>Durée (minutes)<input required type="number" min="15" value={serviceForm.duration_minutes} onChange={(event) => setServiceForm({ ...serviceForm, duration_minutes: Number(event.target.value) })} /></label>
              <label>Unité de prix<input required value={serviceForm.price_unit} onChange={(event) => setServiceForm({ ...serviceForm, price_unit: event.target.value })} /></label>
              <label className="form-span">Description<textarea required minLength={20} rows={3} value={serviceForm.description} onChange={(event) => setServiceForm({ ...serviceForm, description: event.target.value })} /></label>
              <label className="form-span">Lien de l’image (facultatif)<input type="url" value={serviceForm.image_url} onChange={(event) => setServiceForm({ ...serviceForm, image_url: event.target.value })} placeholder="https://…" /></label>
              <button className="button primary" disabled={savingService}>{savingService ? 'Publication…' : 'Publier le service'}</button>
            </form>}
          </section>
        </>
      )}

      {currentView === 'courses' && <section className="panel provider-standalone-panel"><PanelTitle icon={Bike} title="Courses disponibles" /><p className="provider-panel-intro">Acceptez une demande pour commencer la course. Les changements de statut sont enregistrés sur votre compte.</p><label className="provider-course-search"><Search size={18} /><input value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} placeholder="Rechercher une course, un client ou une adresse…" /></label>{visiblePendingJobs.length ? <div className="provider-job-stack">{visiblePendingJobs.map((job) => <ProviderJobCard key={job.id} job={job} updating={updating === job.id} onTransition={transition} onRecordEvent={recordEvent} onReportIncident={reportIncident} transportModes={transportModes} />)}</div> : <EmptyState title={loading ? 'Chargement des demandes…' : pendingJobs.length ? 'Aucun résultat' : 'Aucune course disponible'} text={pendingJobs.length ? 'Essayez un autre terme de recherche.' : 'Les nouvelles demandes qui vous sont attribuées apparaîtront ici.'} />}</section>}

      {currentView === 'livraisons' && <section className="panel provider-standalone-panel"><PanelTitle icon={PackageCheck} title="Mes livraisons actives" /><p className="provider-panel-intro">Cette liste reprend uniquement les courses associées à votre compte de livreur.</p>{activeJobs.length ? <div className="provider-job-stack">{activeJobs.map((job) => <ProviderJobCard key={job.id} job={job} updating={updating === job.id} onTransition={transition} onRecordEvent={recordEvent} onReportIncident={reportIncident} transportModes={transportModes} />)}</div> : <EmptyState title="Aucune livraison en cours" text="Les demandes acceptées seront affichées ici." />}</section>}

      {currentView === 'revenus' && <section className="provider-standalone-panel">
        <div className="provider-metric-grid provider-revenue-metrics">
          <Metric icon={DollarSign} label="Revenus du mois" value={money(monthRevenue)} detail={`${money(recentRevenue)} ces 7 derniers jours`} />
          <Metric icon={PackageCheck} label="Courses terminées" value={completedJobs.length} detail={`${money(totalRevenue)} générés au total`} />
          <Metric icon={Star} label="Note moyenne" value={reviewCount ? `${averageRating.toFixed(1)} / 5` : '—'} detail={reviewCount ? `${reviewCount} avis client${reviewCount === 1 ? '' : 's'}` : 'Aucun avis pour le moment'} />
          <Metric icon={ShieldCheck} label="Solde disponible" value={withdrawalLoading ? '…' : money(availableBalance)} detail={withdrawalLoading ? 'Chargement du solde' : 'Prestations terminées'} />
        </div>
        <section className="panel provider-withdrawal-panel">
          <PanelTitle icon={DollarSign} title="Retirer mon solde" />
          <button className="button secondary small provider-withdrawal-refresh" onClick={() => setWithdrawalReloadKey((key) => key + 1)} disabled={withdrawalLoading}>Actualiser le solde</button>
          <p className="provider-disclaimer">Envoyez une demande de retrait vers votre numéro Mobile Money. Le versement est vérifié et effectué manuellement par l’administration ; aucun transfert automatique n’est connecté.</p>
          <div className="provider-withdrawal-summary"><span>Montant disponible pour une demande</span><strong>{money(availableBalance)}</strong></div>
          {availableBalance > 0 && <button className="button primary small" onClick={() => setShowWithdrawalForm((value) => !value)}>{showWithdrawalForm ? 'Fermer' : 'Demander un retrait'}</button>}
          {showWithdrawalForm && <form className="provider-withdrawal-form" onSubmit={(event) => void submitWithdrawal(event)}>
            <label>Montant à retirer (FCFA)<input required type="number" min="1" step="1" max={availableBalance} value={withdrawalAmount} onChange={(event) => setWithdrawalAmount(event.target.value)} /></label>
            <label>Numéro Mobile Money<input required type="tel" maxLength={16} pattern="\+[1-9][0-9]{7,14}" title="Saisissez un numéro au format international, par exemple +2290123456789." placeholder="+2290123456789" value={withdrawalPhone} onChange={(event) => setWithdrawalPhone(event.target.value)} /></label>
            <button className="button primary" type="submit" disabled={savingWithdrawal || Number(withdrawalAmount) > availableBalance}>{savingWithdrawal ? 'Envoi…' : 'Envoyer la demande'}</button>
          </form>}
          <h3 className="provider-withdrawal-heading">Mes demandes</h3>
          {withdrawalLoading ? <p className="provider-panel-intro">Chargement des demandes…</p> : withdrawals.length ? <div className="provider-withdrawal-list">{withdrawals.map((item) => <article key={item.id}><div><strong>{money(item.amount)}</strong><small>{prettyDate(item.createdAt.slice(0, 10))} · {item.payoutPhone}</small>{item.adminNote && <small>Note : {item.adminNote}</small>}</div><span className={`provider-withdrawal-status ${item.status}`}>{item.status === 'pending' ? 'En attente' : item.status === 'paid' ? 'Versé' : 'Refusé'}</span></article>)}</div> : <EmptyState title="Aucune demande de retrait" text="Vos demandes de versement apparaîtront ici." />}
        </section>
        <section className="panel"><PanelTitle icon={Clock3} title="Prestations terminées" /><div className="provider-history-list">{completedJobs.length ? completedJobs.map((job) => <HistoryRow key={job.id} job={job} />) : <EmptyState title="Aucun revenu enregistré" text="La valeur des prestations terminées apparaîtra ici après confirmation de la livraison." />}</div><p className="provider-disclaimer">Les montants affichés sont les prix des courses terminées et ne constituent pas une preuve d’encaissement par la plateforme.</p></section>
      </section>}

      {currentView === 'historique' && <section className="panel provider-standalone-panel"><PanelTitle icon={Clock3} title="Historique de mes courses" /><div className="provider-history-list">{historyJobs.length ? historyJobs.map((job) => <HistoryRow key={job.id} job={job} />) : <EmptyState title="Aucune course terminée" text="Votre historique se remplira au fil des livraisons." />}</div></section>}

      {currentView === 'profil' && <div className="provider-profile-grid">
        <CourierProfilePanel />
        <section className="panel"><PanelTitle icon={BadgeCheck} title="Mes services publiés" /><div className="provider-service-list">{providerServices.map((service) => <div key={service.id}><span className="service-mini-image"><img src={service.image} alt="" /></span><div><strong>{service.title}</strong><small>{service.categoryName} · {service.city} · {service.duration}</small></div><span className="status-badge confirmed">Actif</span><strong>{money(service.price)}</strong></div>)}{providerServices.length === 0 && <EmptyState title="Aucun service publié" text="Les services de votre compte apparaîtront dans cette section." />}</div></section>
      </div>}

      {currentView === 'parametres' && <div className="provider-profile-grid">
        <section className="panel"><PanelTitle icon={UserRound} title="Informations du compte" actionNode={!editingAccountInfo && <EditAccountInfoButton onClick={() => setEditingAccountInfo(true)} />} />{editingAccountInfo ? <AccountInfoForm user={user} onCancel={() => setEditingAccountInfo(false)} onSaved={() => setEditingAccountInfo(false)} /> : <><SettingsRow label="Nom et prénom" value={user.name} /><SettingsRow label="Adresse e-mail" value={user.email} /><SettingsRow label="Téléphone" value={user.phone || 'Non renseigné'} /><SettingsRow label="Ville de résidence" value={user.city || 'Non renseignée'} /><SettingsRow label="Langue" value="Français" /><SettingsRow label="Rôle" value={<>Livreur <BrandName /></>} /></>}</section>
        <section className="panel"><PanelTitle icon={Settings} title="Sécurité et préférences" /><div className="provider-settings-note"><ShieldCheck size={25} /><div><strong>Compte sécurisé</strong><p>Connectez-vous avec votre adresse e-mail et votre mot de passe. Les préférences avancées et la modification du mot de passe ne sont pas disponibles dans cette version.</p></div></div><Link className="button secondary provider-settings-link" to="/app/provider/aide">Contacter l’assistance <ArrowRight size={17} /></Link></section>
      </div>}

      {currentView === 'aide' && <div className="provider-help-grid">
        <section className="panel"><PanelTitle icon={LifeBuoy} title="Questions fréquentes" /><div className="provider-faq-list">
          <details><summary>Comment accepter une course ?</summary><p>Ouvrez « Mes courses », puis sélectionnez « Accepter » sur une demande en attente qui vous est attribuée.</p></details>
          <details><summary>Comment mettre à jour le statut d’une livraison ?</summary><p>Dans « Mes livraisons », démarrez la course acceptée. Une fois terminée, demandez la confirmation du client.</p></details>
          <details><summary>Où consulter la valeur de mes prestations ?</summary><p>La page « Mes revenus » additionne les montants des courses confirmées comme terminées. Les retraits ne sont pas gérés ici.</p></details>
          <details><summary>Comment mettre à jour mon profil ?</summary><p>Ouvrez « Mon profil » pour corriger vos coordonnées, choisir vos véhicules et ajouter vos justificatifs.</p></details>
        </div></section>
        <section className="panel provider-contact-panel"><PanelTitle icon={LifeBuoy} title="Nous contacter" /><p>Notre équipe peut vous aider pour votre compte ou une course.</p><a href="tel:+2290167891010">+229 01 67 89 10 10</a><a href={`mailto:${supportEmail}?subject=Assistance%20livreur%20Sylas`}>{supportEmail}</a><Link className="button primary" to="/contact">Ouvrir la page contact <ArrowRight size={17} /></Link></section>
      </div>}
    </div>
  );
}

const emptyCourierProfile = (): CourierProfile => ({
  fullName: '',
  phone: '',
  transportModes: [],
  documents: {
    identity_document: { uploaded: false, fileName: '' },
    identity_photo: { uploaded: false, fileName: '' },
    driver_license_document: { uploaded: false, fileName: '' },
    motorcycle_document: { uploaded: false, fileName: '' },
    car_document: { uploaded: false, fileName: '' },
  },
});

function CourierProfilePanel() {
  const { user, showToast, updateCurrentUser } = useApp();
  const userId = user?.id;
  const userName = user?.name ?? '';
  const userPhone = user?.phone ?? '';
  const [profile, setProfile] = useState<CourierProfile>(emptyCourierProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingDocument, setUploadingDocument] = useState<CourierDocumentKind | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    setLoading(true);
    apiRequest<Record<string, unknown>>('/provider/profile')
      .then((raw) => {
        if (!active) return;
        const mapped = mapCourierProfile(raw);
        setProfile({
          ...mapped,
          fullName: mapped.fullName || userName,
          phone: mapped.phone || userPhone,
        });
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Impossible de charger votre dossier livreur.'))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, userName, userPhone]);

  if (!user) return null;

  const toggleTransport = (mode: CourierTransport, checked: boolean) => {
    setProfile((current) => ({
      ...current,
      transportModes: checked
        ? [...current.transportModes.filter((item) => item !== mode), mode]
        : current.transportModes.filter((item) => item !== mode),
    }));
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const raw = await apiRequest<Record<string, unknown>>('/provider/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: profile.fullName.trim(),
          phone: profile.phone.trim(),
          transport_modes: profile.transportModes,
          vehicle_make_model: profile.vehicleMakeModel?.trim() ?? '',
          vehicle_registration: profile.vehicleRegistration?.trim() ?? '',
        }),
      });
      const saved = mapCourierProfile(raw);
      setProfile(saved);
      updateCurrentUser({ name: saved.fullName, phone: saved.phone });
      showToast('Votre profil livreur a été enregistré.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer votre profil livreur.');
    } finally {
      setSaving(false);
    }
  };

  const uploadDocument = async (kind: CourierDocumentKind, file: File) => {
    setError('');
    if (file.size > 5 * 1024 * 1024) {
      setError('Chaque fichier doit faire 5 Mo ou moins.');
      return;
    }
    if (kind === 'identity_photo' && !file.type.startsWith('image/')) {
      setError('La photo d’identité doit être un fichier image.');
      return;
    }
    setUploadingDocument(kind);
    try {
      const result = await apiRequest<{ uploaded: boolean; file_name: string }>(`/provider/profile/documents/${kind}`, {
        method: 'POST',
        body: file,
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Document-Content-Type': file.type,
          'X-Document-Name': encodeURIComponent(file.name),
        },
      });
      setProfile((current) => ({
        ...current,
        documents: { ...current.documents, [kind]: { uploaded: result.uploaded, fileName: result.file_name } },
      }));
      showToast('Le justificatif a été enregistré dans votre dossier privé.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer ce justificatif.');
    } finally {
      setUploadingDocument(null);
    }
  };

  const requiredDocuments: CourierDocumentKind[] = [
    'identity_document', 'identity_photo', 'driver_license_document',
    ...(profile.transportModes.includes('motorcycle') ? ['motorcycle_document' as const] : []),
    ...(profile.transportModes.includes('car') ? ['car_document' as const] : []),
  ];
  const completedItems = [
    Boolean(profile.fullName.trim()),
    Boolean(profile.phone.trim()),
    profile.transportModes.length > 0,
    ...requiredDocuments.map((kind) => profile.documents[kind].uploaded),
  ].filter(Boolean).length;
  const completion = Math.round(completedItems / (requiredDocuments.length + 3) * 100);

  const documentFields: Array<{ kind: CourierDocumentKind; label: string; description: string; accept: string }> = [
    { kind: 'identity_document', label: 'Pièce d’identité', description: 'Carte nationale, passeport ou document officiel.', accept: '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp' },
    { kind: 'identity_photo', label: 'Photo d’identité', description: 'Une photo récente, nette et cadrée.', accept: 'image/jpeg,image/png,image/webp' },
    { kind: 'driver_license_document', label: 'Permis de conduire', description: 'Permis adapté au véhicule utilisé.', accept: '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp' },
    ...(profile.transportModes.includes('motorcycle') ? [{ kind: 'motorcycle_document' as const, label: 'Pièce de la moto', description: 'Carte grise ou document du véhicule.', accept: '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp' }] : []),
    ...(profile.transportModes.includes('car') ? [{ kind: 'car_document' as const, label: 'Pièce de la voiture', description: 'Carte grise ou document du véhicule.', accept: '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp' }] : []),
  ];

  return <section className="panel provider-courier-profile-panel">
    <PanelTitle icon={UserRound} title="Mon dossier livreur" />
    <p className="provider-panel-intro">Renseignez vos coordonnées, les véhicules à votre disposition et les justificatifs associés.</p>
    <div className="provider-profile-completion"><span>Dossier complété</span><strong>{completion} %</strong><i><b style={{ width: `${completion}%` }} /></i></div>
    <form className="provider-courier-profile-form" onSubmit={(event) => void saveProfile(event)}>
      <label>Nom complet<input required minLength={2} maxLength={120} autoComplete="name" value={profile.fullName} onChange={(event) => setProfile((current) => ({ ...current, fullName: event.target.value }))} /></label>
      <label>Téléphone de contact<input required type="tel" maxLength={16} pattern="\+[1-9][0-9]{7,14}" title="Format international, par exemple +2290123456789" placeholder="+2290123456789" value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} /></label>
      <fieldset className="provider-transport-options">
        <legend>Moyen de déplacement disponible</legend>
        <label><input type="checkbox" checked={profile.transportModes.includes('motorcycle')} onChange={(event) => toggleTransport('motorcycle', event.target.checked)} /><Bike size={18} /> Moto</label>
        <label><input type="checkbox" checked={profile.transportModes.includes('car')} onChange={(event) => toggleTransport('car', event.target.checked)} /><Car size={18} /> Voiture</label>
        <label><input type="checkbox" checked={profile.transportModes.includes('bicycle')} onChange={(event) => toggleTransport('bicycle', event.target.checked)} /><Bike size={18} /> Vélo</label>
      </fieldset>
      <div className="provider-vehicle-fields">
        <label>Marque et modèle<input maxLength={140} value={profile.vehicleMakeModel ?? ''} onChange={(event) => setProfile((current) => ({ ...current, vehicleMakeModel: event.target.value }))} placeholder="Ex. Yamaha Crypton" /></label>
        <label>Immatriculation<input maxLength={80} value={profile.vehicleRegistration ?? ''} onChange={(event) => setProfile((current) => ({ ...current, vehicleRegistration: event.target.value }))} placeholder="Si applicable" /></label>
      </div>
      <button className="button primary" type="submit" disabled={saving || loading || profile.transportModes.length === 0}><Save size={17} />{saving ? 'Enregistrement…' : 'Enregistrer mes informations'}</button>
    </form>
    <div className="provider-courier-documents">
      <div className="provider-panel-title"><h2><Upload size={19} />Pièces justificatives</h2></div>
      <p className="provider-document-privacy">Les fichiers sont privés et accessibles uniquement depuis ce compte. PDF, JPEG, PNG ou WebP, 5 Mo maximum par fichier.</p>
      {loading ? <p className="provider-panel-intro">Chargement de votre dossier…</p> : <div className="provider-document-list">{documentFields.map(({ kind, label, description, accept }) => <label className="provider-document-row" key={kind}>
        <span><strong>{label}</strong><small>{description}</small>{profile.documents[kind].uploaded && <em>Enregistré : {profile.documents[kind].fileName}</em>}</span>
        <span className="button secondary small">{uploadingDocument === kind ? 'Envoi…' : profile.documents[kind].uploaded ? 'Remplacer' : 'Ajouter'}<input type="file" aria-label={`${label} : ${profile.documents[kind].uploaded ? 'remplacer le fichier' : 'ajouter un fichier'}`} accept={accept} disabled={uploadingDocument !== null} onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void uploadDocument(kind, file);
        }} /></span>
      </label>)}</div>}
    </div>
    {error && <p className="auth-error" role="alert">{error}</p>}
  </section>;
}

function Metric({ icon: Icon, label, value, detail, to }: { icon: typeof Bike; label: string; value: string | number; detail: string; to?: string }) {
  const content = <><span className="provider-metric-icon"><Icon size={23} /></span><div><small>{label}</small><strong>{value}</strong><span>{detail}</span></div>{to && <ArrowRight className="provider-metric-arrow" size={18} />}</>;
  return to ? <Link className="provider-metric-card" to={to}>{content}</Link> : <article className="provider-metric-card">{content}</article>;
}

function PanelTitle({ icon: Icon, title, action, actionLabel, actionNode }: { icon: typeof Bike; title: string; action?: string; actionLabel?: string; actionNode?: ReactNode }) {
  return <div className="provider-panel-title"><h2><Icon size={21} />{title}</h2>{action && <Link to={action}>{actionLabel} <ArrowRight size={15} /></Link>}{actionNode}</div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="provider-empty-state"><PackageCheck size={30} /><strong>{title}</strong><p>{text}</p></div>;
}

function ProviderJobCard({ job, updating, onTransition, onRecordEvent, onReportIncident, transportModes, compact = false }: { job: Appointment; updating: boolean; onTransition: (id: string, status: AppointmentStatus, transportMode?: CourierTransport) => void; onRecordEvent: (id: string, event: 'pickup_arrival' | 'parcel_collected' | 'delivery_departure' | 'destination_arrival') => void; onReportIncident: (id: string, kind: 'accident' | 'panne' | 'colis_endommage' | 'client_absent' | 'autre', description: string) => Promise<void>; transportModes: CourierTransport[]; compact?: boolean }) {
  const [selectedTransportMode, setSelectedTransportMode] = useState<CourierTransport | ''>(job.usedTransportMode || '');
  const [incidentKind, setIncidentKind] = useState<'accident' | 'panne' | 'colis_endommage' | 'client_absent' | 'autre'>('accident');
  const [incidentDescription, setIncidentDescription] = useState('');
  const [incidentOpen, setIncidentOpen] = useState(false);
  const chosenTransportMode = selectedTransportMode || transportModes[0] || '';
  const transportLabels: Record<CourierTransport, string> = { motorcycle: 'Moto', car: 'Voiture', bicycle: 'Vélo' };
  const packageLabel = packageTypeLabel(job.packageType);
  return <article className={compact ? 'provider-job-card compact' : 'provider-job-card'}>
    <div className="provider-job-heading"><div><strong>{job.serviceTitle}</strong><small>#{job.id} · Client : {job.customer}</small></div><StatusBadge status={job.status} /></div>
    <div className="provider-job-details"><span><MapPin size={15} />{job.pickupContactName ? `Départ : ${formatAddress(job.pickupAddress, job.pickupDistrict, job.pickupCity)} · ${job.pickupContactName} · ${job.pickupContactPhone}` : job.address}</span>{job.pickupContactName && <span><MapPin size={15} />Arrivée : {formatAddress(job.destinationAddress, job.destinationDistrict, job.destinationCity)} · {job.recipientName} · {job.recipientPhone}</span>}{job.pickupContactName && <span><PackageCheck size={15} />{packageLabel}</span>}{job.requestedTransportMode && <span><Bike size={15} />Véhicule souhaité : {transportModeLabel(job.requestedTransportMode)}</span>}{job.notes && <span>{job.notes}</span>}<span><CalendarDays size={15} />{prettyDate(job.date)} · {job.time}</span></div>
    <div className="provider-job-footer"><strong>{money(job.amount)}</strong><div>
      {job.status === 'pending' && <><button className="button primary small" disabled={updating} onClick={() => onTransition(job.id, 'confirmed')}><Check size={15} />Accepter</button><button className="button danger small" disabled={updating} onClick={() => onTransition(job.id, 'cancelled')}>Refuser</button></>}
      {job.status === 'confirmed' && <>
        {transportModes.length > 0
          ? <label className="provider-job-transport"><span>Moyen utilisé</span><select aria-label={`Moyen de déplacement pour la livraison ${job.id}`} value={chosenTransportMode} onChange={(event) => setSelectedTransportMode(event.target.value as CourierTransport)}>{transportModes.map((mode) => <option value={mode} key={mode}>{transportLabels[mode]}</option>)}</select></label>
          : <Link className="provider-job-profile-link" to="/app/provider/profil">Renseigner un moyen de déplacement</Link>}
        <button className="button primary small" disabled={updating || !chosenTransportMode} onClick={() => onTransition(job.id, 'in_progress', chosenTransportMode || undefined)}>Je pars chercher le colis</button>
        <button className="button danger small" disabled={updating} onClick={() => onTransition(job.id, 'cancelled')}>Annuler</button>
      </>}
      {job.status === 'in_progress' && <>
        {job.nextDeliveryEvent === 'pickup_arrival' && <button className="button primary small" disabled={updating} onClick={() => onRecordEvent(job.id, 'pickup_arrival')}>Arrivé au retrait</button>}
        {job.nextDeliveryEvent === 'parcel_collected' && <button className="button primary small" disabled={updating} onClick={() => onRecordEvent(job.id, 'parcel_collected')}>Colis récupéré</button>}
        {job.nextDeliveryEvent === 'delivery_departure' && <button className="button primary small" disabled={updating} onClick={() => onRecordEvent(job.id, 'delivery_departure')}>Je pars livrer</button>}
        {job.nextDeliveryEvent === 'destination_arrival' && <button className="button primary small" disabled={updating} onClick={() => onRecordEvent(job.id, 'destination_arrival')}>Arrivé à destination</button>}
        {job.nextDeliveryEvent === 'parcel_handed_over' && <button className="button primary small" disabled={updating} onClick={() => onTransition(job.id, 'completion_requested')}>Colis remis</button>}
        <details className="provider-incident-report" open={incidentOpen} onToggle={(event) => setIncidentOpen(event.currentTarget.open)}>
          <summary>Signaler un incident</summary>
          <form onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void onReportIncident(job.id, incidentKind, incidentDescription).then(() => {
              setIncidentDescription('');
              setIncidentOpen(false);
            }).catch(() => undefined);
          }}>
            <label>Type d’incident<select value={incidentKind} onChange={(event) => setIncidentKind(event.target.value as typeof incidentKind)}>
              <option value="accident">Accident</option><option value="panne">Panne</option><option value="colis_endommage">Colis endommagé</option><option value="client_absent">Client absent</option><option value="autre">Autre</option>
            </select></label>
            <label>Description<textarea required minLength={2} maxLength={2000} value={incidentDescription} onChange={(event) => setIncidentDescription(event.target.value)} /></label>
            <button className="button secondary small" type="submit" disabled={updating}>Envoyer le signalement</button>
          </form>
        </details>
      </>}
      {job.status === 'completion_requested' && <span className="provider-awaiting-confirmation">En attente du client</span>}
    </div></div>
  </article>;
}

function HistoryRow({ job }: { job: Appointment }) {
  const address = job.pickupContactName
    ? `${formatAddress(job.pickupAddress, job.pickupDistrict, job.pickupCity)} → ${formatAddress(job.destinationAddress, job.destinationDistrict, job.destinationCity)}`
    : job.address;
  return <article className="provider-history-row"><span className="provider-history-icon">{job.status === 'completed' ? <Check size={19} /> : <X size={19} />}</span><div><strong>{job.serviceTitle}</strong><small>{job.customer} · {address}</small><small>{prettyDate(job.date)} · {job.time}</small></div><strong>{money(job.amount)}</strong><StatusBadge status={job.status} /></article>;
}

function SettingsRow({ label, value }: { label: string; value: ReactNode }) {
  return <div className="provider-settings-row"><span>{label}</span><strong>{value}</strong></div>;
}
