import { ArrowRight, Bike, CalendarDays, CheckCircle2, MapPin, PackageCheck, Search, Star, WalletCards, X, XCircle } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { formatAddress, money, packageTypeLabel, prettyDate, statusLabel, transportModeLabel } from '../lib/format';
import { mobileMoneyStatusLabels } from '../lib/paymentOptions';
import { useApp } from '../lib/useApp';
import type { Appointment, AppointmentStatus } from '../lib/types';

const tabs: Array<'all' | AppointmentStatus> = ['all', 'pending', 'confirmed', 'in_progress', 'completion_requested', 'completed', 'failed', 'cancelled'];

export default function AppointmentsPage() {
  const { appointments, payments, updateAppointment, rateAppointment, loading } = useApp();
  const [tab, setTab] = useState<'all' | AppointmentStatus>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [rating, setRating] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [savingRating, setSavingRating] = useState(false);
  const relevant = useMemo(() => appointments.filter((item) => {
    const matchesTab = tab === 'all' || item.status === tab;
    const value = `${item.serviceTitle} ${item.provider} ${item.address} ${item.id}`.toLocaleLowerCase();
    return matchesTab && value.includes(query.trim().toLocaleLowerCase());
  }), [appointments, query, tab]);
  const selectedPayment = selected ? payments.find((item) => item.appointmentId === selected.id) : undefined;

  const openDetails = (appointment: Appointment) => {
    setRating(5);
    setRatingComment('');
    setSelected(appointment);
  };

  const submitRating = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || selected.status !== 'completed') return;
    setSavingRating(true);
    setError('');
    try {
      const saved = await rateAppointment(selected.id, rating, ratingComment);
      setSelected((current) => current?.id === selected.id ? { ...current, customerRating: saved } : current);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer votre avis.');
    } finally {
      setSavingRating(false);
    }
  };

  const updateStatus = async (appointment: Appointment, status: AppointmentStatus) => {
    setUpdating(appointment.id);
    setError('');
    try {
      await updateAppointment(appointment.id, status);
      setSelected((current) => current?.id === appointment.id ? { ...current, status } : current);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La mise à jour de la livraison a échoué.');
    } finally {
      setUpdating(null);
    }
  };

  return <div className="dashboard-page customer-workspace-page">
    <div className="page-heading"><div><span className="eyebrow">Espace client</span><h1>Mes livraisons</h1><p>Consultez les demandes, leur statut, leur adresse et le livreur assigné.</p></div><Link className="button primary" to="/app/customer/create">Créer une livraison <ArrowRight size={16} /></Link></div>
    {error && <div className="auth-error" role="alert">{error}</div>}
    <section className="panel customer-deliveries-panel">
      <div className="customer-deliveries-toolbar"><div className="customer-delivery-tabs">{tabs.map((item) => <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item === 'all' ? 'Toutes' : statusLabel(item)}</button>)}</div><label className="table-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher une livraison…" /></label></div>
      {relevant.length ? <div className="customer-delivery-list">{relevant.map((appointment) => {
        const payment = payments.find((item) => item.appointmentId === appointment.id);
        return <article className="panel customer-delivery-card" key={appointment.id}>
          <div className="customer-delivery-card-heading"><div><span className="eyebrow">Livraison #{appointment.id.slice(0, 8)}</span><h2>{appointment.serviceTitle}</h2></div><StatusBadge status={appointment.status} customerView /></div>
          <div className="customer-delivery-details">
            <span><CalendarDays size={16} /><strong>{prettyDate(appointment.date)} · {appointment.time}</strong></span>
            <span><MapPin size={16} /><strong>{appointment.pickupContactName ? `${formatAddress(appointment.pickupAddress, appointment.pickupDistrict, appointment.pickupCity)} → ${formatAddress(appointment.destinationAddress, appointment.destinationDistrict, appointment.destinationCity)}` : appointment.address}</strong></span>
            <span><Bike size={16} /><strong>{appointment.provider}</strong></span>
            <span><WalletCards size={16} /><strong>{money(appointment.amount)}</strong></span>
          </div>
          <div className="customer-delivery-card-footer">
            <button className="button secondary small" onClick={() => openDetails(appointment)}>Voir le détail <ArrowRight size={15} /></button>
            {['pending', 'confirmed'].includes(appointment.status) && <button className="button danger small" disabled={updating === appointment.id} onClick={() => void updateStatus(appointment, 'cancelled')}><XCircle size={15} /> Annuler</button>}
            {appointment.status === 'completion_requested' && <button className="button primary small" disabled={updating === appointment.id} onClick={() => void updateStatus(appointment, 'completed')}><CheckCircle2 size={15} /> Confirmer la livraison</button>}
            {appointment.status === 'completed' && <button className="button secondary small" onClick={() => openDetails(appointment)}><Star size={15} /> {appointment.customerRating ? 'Voir mon avis' : 'Évaluer le livreur'}</button>}
            {payment && <span className={`customer-payment-status ${payment.status}`}>{mobileMoneyStatusLabels[payment.status]}</span>}
          </div>
        </article>;
      })}</div> : !loading && <div className="customer-empty-panel"><PackageCheck size={34} /><h2>Aucune livraison trouvée</h2><p>{appointments.length ? 'Essayez un autre filtre ou une autre recherche.' : 'Vos demandes apparaîtront ici après leur création.'}</p>{!appointments.length && <Link className="button primary" to="/app/customer/create">Créer une livraison</Link>}</div>}
    </section>
    {selected && <div className="provider-logout-backdrop"><section className="provider-logout-dialog customer-delivery-dialog" role="dialog" aria-modal="true" aria-labelledby="customer-delivery-detail-title">
      <button className="icon-button customer-detail-close" aria-label="Fermer le détail" onClick={() => setSelected(null)}><X size={18} /></button>
      <span><PackageCheck size={34} /></span><h2 id="customer-delivery-detail-title">Détail de la livraison</h2>
      <p>{selected.serviceTitle} · Référence #{selected.id.slice(0, 8)}</p>
      <div className="customer-detail-content">
        <div><small>Statut</small><StatusBadge status={selected.status} customerView /></div>
        <div><small>Date et heure</small><strong>{prettyDate(selected.date)} · {selected.time}</strong></div>
        {selected.pickupContactName ? <>
          <div><small>Départ · Personne qui remet</small><strong>{selected.pickupContactName} · {selected.pickupContactPhone}</strong></div>
          <div><small>Adresse de départ</small><strong>{formatAddress(selected.pickupAddress, selected.pickupDistrict, selected.pickupCity)}</strong></div>
          <div><small>Arrivée · Personne qui reçoit</small><strong>{selected.recipientName} · {selected.recipientPhone}</strong></div>
          <div><small>Adresse d’arrivée</small><strong>{formatAddress(selected.destinationAddress, selected.destinationDistrict, selected.destinationCity)}</strong></div>
          <div><small>Type de colis</small><strong>{packageTypeLabel(selected.packageType)}</strong></div>
          <div><small>Véhicule souhaité</small><strong>{transportModeLabel(selected.requestedTransportMode)}</strong></div>
        </> : <div><small>Adresse de livraison</small><strong>{selected.address}</strong></div>}
        <div><small>Livreur assigné</small><strong>{selected.provider}</strong></div>
        <div><small>Montant</small><strong>{money(selected.amount)}</strong></div>
        {selected.notes && <div><small>Instructions</small><strong>{selected.notes}</strong></div>}
        {selectedPayment && <div><small>Paiement</small><strong>{mobileMoneyStatusLabels[selectedPayment.status]}</strong></div>}
      </div>
      {selected.status === 'completion_requested' && <button className="button primary" disabled={updating === selected.id} onClick={() => void updateStatus(selected, 'completed')}><CheckCircle2 size={16} /> Confirmer la livraison</button>}
      {selected.status === 'completed' && (selected.customerRating
        ? <section className="customer-rating-result" aria-label="Votre évaluation">
            <strong>Votre évaluation</strong>
            <span className="customer-rating-stars" aria-label={`${selected.customerRating.rating} étoiles sur 5`}>{Array.from({ length: 5 }, (_, index) => <Star key={index} size={17} fill={index < selected.customerRating!.rating ? 'currentColor' : 'none'} />)}</span>
            {selected.customerRating.comment && <p>{selected.customerRating.comment}</p>}
          </section>
        : <form className="customer-rating-form" onSubmit={(event) => void submitRating(event)}>
            <strong>Évaluez le livreur</strong>
            <p>Votre note concerne uniquement cette livraison terminée.</p>
            <div className="customer-rating-stars" role="radiogroup" aria-label="Votre note sur 5">
              {Array.from({ length: 5 }, (_, index) => {
                const value = index + 1;
                return <button type="button" key={value} aria-pressed={rating === value} aria-label={`${value} étoile${value > 1 ? 's' : ''}`} onClick={() => setRating(value)}><Star size={22} fill={value <= rating ? 'currentColor' : 'none'} /></button>;
              })}
            </div>
            <label>Commentaire (facultatif)<textarea maxLength={1000} rows={3} value={ratingComment} onChange={(event) => setRatingComment(event.target.value)} placeholder="Partagez votre expérience avec le livreur" /></label>
            <button className="button primary" type="submit" disabled={savingRating}>{savingRating ? 'Enregistrement…' : 'Envoyer mon avis'}</button>
          </form>)}
      <button className="button secondary" onClick={() => setSelected(null)}>Fermer</button>
    </section></div>}
  </div>;
}
