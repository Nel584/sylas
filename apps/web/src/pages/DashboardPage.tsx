import { ArrowRight, Bike, CalendarDays, CheckCircle2, Clock3, MapPin, PackageCheck, WalletCards } from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandName from '../components/BrandName';
import ServiceCard from '../components/ServiceCard';
import StatusBadge from '../components/StatusBadge';
import { useApp } from '../lib/useApp';
import { formatAddress, money, prettyDate } from '../lib/format';
import type { Appointment } from '../lib/types';

const activeStatuses = ['confirmed', 'in_progress'];
const trackableStatuses = ['pending', ...activeStatuses, 'completion_requested'];

export default function DashboardPage() {
  const { user, appointments, payments, services, loading } = useApp();
  if (!user) return null;

  const pending = appointments.filter((item) => item.status === 'pending');
  const inProgress = appointments.filter((item) => activeStatuses.includes(item.status));
  const awaitingConfirmation = appointments.filter((item) => item.status === 'completion_requested');
  const completed = appointments.filter((item) => item.status === 'completed');
  const recent = [...appointments].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)).slice(0, 4);
  const trackable = [...appointments]
    .filter((item) => trackableStatuses.includes(item.status))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const featured = trackable[0] ?? recent[0];
  const paidTotal = payments.filter((payment) => payment.status === 'paid').reduce((total, payment) => total + payment.amount, 0);
  const dueTotal = payments
    .filter((payment) => payment.status === 'pending' && payment.appointmentStatus !== 'cancelled')
    .reduce((total, payment) => total + payment.amount, 0);

  return (
    <div className="dashboard-page provider-page customer-dashboard">
      <section className="provider-page-hero provider-page-hero-dashboard customer-page-hero">
        <div>
          <span className="eyebrow">Espace client <BrandName /></span>
          <h1>Bonjour {user.name.split(' ')[0]} !</h1>
          <p>Créez une livraison, suivez son avancement et consultez vos paiements.</p>
          <Link className="provider-hero-cta" to="/app/customer/create"><span><PackageCheck size={17} /></span>Créer une livraison <ArrowRight size={16} /></Link>
        </div>
        <img src="/images/sylas-home-courier.png" alt="Livreur Sylas prêt à effectuer une livraison" />
      </section>

      <div className="provider-metric-grid customer-metric-grid">
        <Metric icon={Bike} label="Livraisons en attente" value={pending.length} detail="En attente d’un livreur" to="/app/customer/deliveries" />
        <Metric icon={PackageCheck} label="Livraisons en cours" value={inProgress.length} detail="Acceptées ou en cours" to="/app/customer/deliveries" />
        <Metric icon={Clock3} label="Livrées, à confirmer" value={awaitingConfirmation.length} detail="Confirmation du client requise" to="/app/customer/deliveries" />
        <Metric icon={CheckCircle2} label="Livraisons terminées" value={completed.length} detail="Historique de vos livraisons" to="/app/customer/deliveries" />
        <Metric icon={WalletCards} label="Payé / restant dû" value={`${money(paidTotal)} / ${money(dueTotal)}`} detail="Seules les transactions confirmées sont payées" to="/app/customer/payments" />
      </div>

      <div className="provider-dashboard-grid customer-dashboard-grid">
        <section className="panel provider-list-panel">
          <PanelTitle icon={Bike} title="Services disponibles" action="/app/customer/create" actionLabel="Créer une livraison" />
          {services.length ? <div className="service-grid compact-grid customer-service-grid">{services.slice(0, 3).map((service) => <ServiceCard key={service.id} service={service} compact />)}</div> : !loading && <EmptyState title="Aucun service disponible" text="Les nouveaux services apparaîtront ici dès qu’ils seront publiés." />}
        </section>

        <div className="provider-dashboard-side">
          <section className="panel provider-list-panel customer-next-panel">
            <PanelTitle icon={CalendarDays} title={trackable.length ? 'Ma livraison à suivre' : 'Ma livraison la plus récente'} action="/app/customer/deliveries" actionLabel="Tout voir" />
            {featured ? <AppointmentCard appointment={featured} /> : <EmptyState title="Aucune livraison pour le moment" text="Choisissez un service pour créer votre première demande." />}
            {!featured && <Link className="button primary small customer-book-link" to="/app/customer/create">Créer une livraison <ArrowRight size={15} /></Link>}
          </section>
          <section className="panel provider-location-card customer-address-card">
            <PanelTitle icon={MapPin} title="Adresse de la livraison" />
            <div className="customer-address-map"><MapPin size={23} /><strong>{featured?.address || user.city || 'Votre adresse'}</strong></div>
            <small>{featured ? 'Adresse communiquée pour cette livraison.' : 'L’adresse sera affichée après votre réservation.'}</small>
          </section>
        </div>
      </div>

      <section className="panel provider-list-panel">
        <PanelTitle icon={Clock3} title="Activité récente" action="/app/customer/deliveries" actionLabel="Voir mes livraisons" />
        {recent.length ? <div className="provider-recent-list customer-recent-list">{recent.map((appointment) => <ActivityRow key={appointment.id} appointment={appointment} />)}</div> : <EmptyState title="Aucune activité récente" text="Vos demandes de livraison et leurs changements de statut apparaîtront ici." />}
      </section>
    </div>
  );
}

function Metric({ icon: Icon, label, value, detail, to }: { icon: typeof Bike; label: string; value: string | number; detail: string; to: string }) {
  return <Link className="provider-metric-card" to={to}><span className="provider-metric-icon"><Icon size={23} /></span><div><small>{label}</small><strong>{value}</strong><span>{detail}</span></div><ArrowRight className="provider-metric-arrow" size={18} /></Link>;
}

function PanelTitle({ icon: Icon, title, action, actionLabel }: { icon: typeof Bike; title: string; action?: string; actionLabel?: string }) {
  return <div className="provider-panel-title"><h2><Icon size={20} />{title}</h2>{action && <Link to={action}>{actionLabel} <ArrowRight size={15} /></Link>}</div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="provider-empty-state"><PackageCheck size={29} /><strong>{title}</strong><p>{text}</p></div>;
}

function AppointmentCard({ appointment }: { appointment: Appointment }) {
  return <article className="provider-job-card customer-appointment-card">
    <div className="provider-job-heading"><div><strong>{appointment.serviceTitle}</strong><small>Livraison #{appointment.id.slice(0, 8)}</small></div><StatusBadge status={appointment.status} customerView /></div>
    <div className="provider-job-details"><span><CalendarDays size={15} />{prettyDate(appointment.date)} · {appointment.time}</span><span><MapPin size={15} />{appointment.pickupContactName ? `${formatAddress(appointment.pickupAddress, appointment.pickupDistrict, appointment.pickupCity)} → ${formatAddress(appointment.destinationAddress, appointment.destinationDistrict, appointment.destinationCity)}` : appointment.address}</span><span><Bike size={15} />Livreur : {appointment.provider}</span></div>
    <div className="provider-job-footer"><strong>{money(appointment.amount)}</strong><Link className="button secondary small" to="/app/customer/deliveries">Voir le détail <ArrowRight size={14} /></Link></div>
  </article>;
}

function ActivityRow({ appointment }: { appointment: Appointment }) {
  return <article className="provider-history-row customer-activity-row">
    <span className="provider-history-icon"><PackageCheck size={18} /></span>
    <div><strong>{appointment.serviceTitle}</strong><small>{prettyDate(appointment.date)} · {appointment.time}</small></div>
    <strong>{money(appointment.amount)}</strong>
    <StatusBadge status={appointment.status} customerView />
  </article>;
}
