import { ArrowRight, BadgeCheck, Bike, CalendarDays, Check, Clock3, DollarSign, LifeBuoy, MapPin, PackageCheck, Plus, Search, Settings, ShieldCheck, Star, UserRound, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { useApp } from '../lib/AppContext';
import { money, prettyDate } from '../lib/format';
import type { Appointment, AppointmentStatus } from '../lib/types';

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
  dashboard: { title: 'Bonjour', subtitle: 'Prêt à livrer et à gagner avec SYLAS ?' },
  courses: { title: 'Mes courses', subtitle: 'Consultez les nouvelles demandes et prenez-les en charge.' },
  livraisons: { title: 'Mes livraisons', subtitle: 'Suivez les courses que vous avez acceptées.' },
  revenus: { title: 'Mes revenus', subtitle: 'Consultez la valeur de vos prestations terminées.' },
  historique: { title: 'Mon historique', subtitle: 'Retrouvez les courses clôturées et leur statut.' },
  profil: { title: 'Mon profil', subtitle: 'Les informations disponibles sur votre compte SYLAS.' },
  parametres: { title: 'Paramètres', subtitle: 'Consultez les informations et options de votre espace.' },
  aide: { title: 'Centre d’aide et support', subtitle: 'Retrouvez des réponses et contactez notre équipe.' },
} as const;

type ProviderView = keyof typeof viewCopy;

export default function ProviderPage() {
  const { pathname } = useLocation();
  const view = (pathname.split('/').filter(Boolean).pop() || 'dashboard') as ProviderView;
  const currentView: ProviderView = view in viewCopy ? view : 'dashboard';
  const { user, appointments, providerServices, categories, loading, updateAppointment, createService } = useApp();
  const [updating, setUpdating] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [serviceForm, setServiceForm] = useState(emptyService);
  const [savingService, setSavingService] = useState(false);
  const [courseSearch, setCourseSearch] = useState('');
  if (!user) return null;

  const pendingJobs = appointments.filter((item) => item.status === 'pending');
  const activeJobs = appointments.filter((item) => activeStatuses.includes(item.status));
  const completedJobs = appointments.filter((item) => item.status === 'completed');
  const historyJobs = appointments.filter((item) => ['completed', 'cancelled'].includes(item.status))
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  const totalRevenue = completedJobs.reduce((sum, item) => sum + item.amount, 0);
  const now = new Date();
  const monthRevenue = completedJobs
    .filter((job) => job.date.slice(0, 7) === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
    .reduce((sum, job) => sum + job.amount, 0);
  const recentDailyRevenue = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index));
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return {
      dateKey,
      amount: completedJobs.filter((job) => job.date === dateKey).reduce((sum, job) => sum + job.amount, 0),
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

  const transition = async (id: string, status: AppointmentStatus) => {
    setUpdating(id);
    setError('');
    try {
      await updateAppointment(id, status);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La mise à jour de la course a échoué.');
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

  return (
    <div className={`dashboard-page provider-page provider-view-${currentView}`}>
      <section className={`provider-page-hero provider-page-hero-${currentView}`}>
        <div>
          <span className="eyebrow">Espace livreur SYLAS</span>
          <h1>{currentView === 'dashboard' ? `${pageCopy.title} ${user.name.split(' ')[0]} !` : pageCopy.title}</h1>
          <p>{pageCopy.subtitle}</p>
        </div>
        <img src="/images/sylas-home-courier.png" alt="Livreur SYLAS prêt à effectuer une livraison" />
      </section>

      {error && <div className="auth-error" role="alert">{error}</div>}

      {currentView === 'dashboard' && (
        <>
          <div className="provider-metric-grid">
            <Metric icon={Bike} label="Courses à traiter" value={pendingJobs.length} detail="Demandes en attente" to="/app/provider/courses" />
            <Metric icon={PackageCheck} label="Livraisons en cours" value={activeJobs.length} detail="Courses acceptées" to="/app/provider/livraisons" />
            <Metric icon={DollarSign} label="Prestations terminées" value={money(totalRevenue)} detail={`${completedJobs.length} course${completedJobs.length === 1 ? '' : 's'} clôturée${completedJobs.length === 1 ? '' : 's'}`} to="/app/provider/revenus" />
            <Metric icon={Star} label="Note moyenne" value={averageRating.toFixed(1)} detail={`${providerServices.length} service${providerServices.length === 1 ? '' : 's'} publié${providerServices.length === 1 ? '' : 's'}`} />
          </div>

          <div className="provider-dashboard-grid">
            <section className="panel provider-list-panel">
              <PanelTitle icon={Bike} title="Courses disponibles" action="/app/provider/courses" actionLabel="Voir toutes les courses" />
              {pendingJobs.length ? <div className="provider-job-stack">{pendingJobs.slice(0, 3).map((job) => <ProviderJobCard key={job.id} job={job} updating={updating === job.id} onTransition={transition} />)}</div> : <EmptyState title="Aucune nouvelle course" text="Les demandes qui vous sont attribuées apparaîtront ici." />}
            </section>
            <div className="provider-dashboard-side">
              <section className="panel provider-location-card">
                <PanelTitle icon={MapPin} title="Ma zone de livraison" />
                <div className="provider-location-map"><span><MapPin size={20} /></span><strong>{user.city || 'Ville non renseignée'}</strong></div>
                <small>Ville indiquée dans les informations de votre compte</small>
              </section>
              <section className="panel provider-list-panel">
                <PanelTitle icon={PackageCheck} title="Livraison en cours" action="/app/provider/livraisons" actionLabel="Voir mes livraisons" />
                {activeJobs.length ? <div className="provider-job-stack">{activeJobs.slice(0, 2).map((job) => <ProviderJobCard key={job.id} job={job} updating={updating === job.id} onTransition={transition} compact />)}</div> : <EmptyState title="Aucune livraison en cours" text="Vos courses acceptées s’afficheront ici." />}
              </section>
            </div>
          </div>

          <div className="provider-dashboard-grid">
            <section className="panel provider-list-panel">
              <PanelTitle icon={DollarSign} title="Mes gains du mois" action="/app/provider/revenus" actionLabel="Voir mes revenus" />
              <div className="provider-revenue-summary"><strong>{money(monthRevenue)}</strong><span>Revenus du mois · {money(totalRevenue)} au total</span></div>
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

      {currentView === 'courses' && <section className="panel provider-standalone-panel"><PanelTitle icon={Bike} title="Courses disponibles" /><p className="provider-panel-intro">Acceptez une demande pour commencer la course. Les changements de statut sont enregistrés sur votre compte.</p><label className="provider-course-search"><Search size={18} /><input value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} placeholder="Rechercher une course, un client ou une adresse…" /></label>{visiblePendingJobs.length ? <div className="provider-job-stack">{visiblePendingJobs.map((job) => <ProviderJobCard key={job.id} job={job} updating={updating === job.id} onTransition={transition} />)}</div> : <EmptyState title={loading ? 'Chargement des demandes…' : pendingJobs.length ? 'Aucun résultat' : 'Aucune course disponible'} text={pendingJobs.length ? 'Essayez un autre terme de recherche.' : 'Les nouvelles demandes qui vous sont attribuées apparaîtront ici.'} />}</section>}

      {currentView === 'livraisons' && <section className="panel provider-standalone-panel"><PanelTitle icon={PackageCheck} title="Mes livraisons actives" /><p className="provider-panel-intro">Cette liste reprend uniquement les courses associées à votre compte de livreur.</p>{activeJobs.length ? <div className="provider-job-stack">{activeJobs.map((job) => <ProviderJobCard key={job.id} job={job} updating={updating === job.id} onTransition={transition} />)}</div> : <EmptyState title="Aucune livraison en cours" text="Les demandes acceptées seront affichées ici." />}</section>}

      {currentView === 'revenus' && <section className="provider-standalone-panel">
        <div className="provider-metric-grid provider-revenue-metrics">
          <Metric icon={DollarSign} label="Revenus du mois" value={money(monthRevenue)} detail={`${money(recentRevenue)} ces 7 derniers jours`} />
          <Metric icon={PackageCheck} label="Courses terminées" value={completedJobs.length} detail={`${money(totalRevenue)} générés au total`} />
          <Metric icon={Star} label="Note moyenne" value={averageRating.toFixed(1)} detail="Services publiés" />
          <Metric icon={ShieldCheck} label="Solde disponible" value="—" detail="Retraits non disponibles" />
        </div>
        <section className="panel"><PanelTitle icon={Clock3} title="Prestations terminées" /><div className="provider-history-list">{completedJobs.length ? completedJobs.map((job) => <HistoryRow key={job.id} job={job} />) : <EmptyState title="Aucun revenu enregistré" text="La valeur des prestations terminées apparaîtra ici après confirmation de la livraison." />}</div><p className="provider-disclaimer">Les montants affichés correspondent à la valeur des courses terminées. Les versements et retraits ne sont pas gérés par cette version de la plateforme.</p></section>
      </section>}

      {currentView === 'historique' && <section className="panel provider-standalone-panel"><PanelTitle icon={Clock3} title="Historique de mes courses" /><div className="provider-history-list">{historyJobs.length ? historyJobs.map((job) => <HistoryRow key={job.id} job={job} />) : <EmptyState title="Aucune course terminée" text="Votre historique se remplira au fil des livraisons." />}</div></section>}

      {currentView === 'profil' && <div className="provider-profile-grid">
        <section className="panel"><PanelTitle icon={UserRound} title="Informations personnelles" /><div className="provider-profile-card"><span className="provider-profile-avatar">{user.avatar}</span><div><h2>{user.name}</h2><p><span>E-mail</span><strong>{user.email}</strong></p><p><span>Ville</span><strong>{user.city || 'Non renseignée'}</strong></p><p><span>Compte</span><strong className="provider-verified"><ShieldCheck size={16} /> Livreur SYLAS</strong></p></div></div><p className="provider-disclaimer">Les coordonnées enregistrées dans le compte sont affichées ici. La modification du profil n’est pas encore disponible.</p></section>
        <section className="panel"><PanelTitle icon={BadgeCheck} title="Mes services publiés" /><div className="provider-service-list">{providerServices.map((service) => <div key={service.id}><span className="service-mini-image"><img src={service.image} alt="" /></span><div><strong>{service.title}</strong><small>{service.categoryName} · {service.city} · {service.duration}</small></div><span className="status-badge confirmed">Actif</span><strong>{money(service.price)}</strong></div>)}{providerServices.length === 0 && <EmptyState title="Aucun service publié" text="Les services de votre compte apparaîtront dans cette section." />}</div></section>
      </div>}

      {currentView === 'parametres' && <div className="provider-profile-grid">
        <section className="panel"><PanelTitle icon={UserRound} title="Informations du compte" /><SettingsRow label="Nom et prénom" value={user.name} /><SettingsRow label="Adresse e-mail" value={user.email} /><SettingsRow label="Ville de résidence" value={user.city || 'Non renseignée'} /><SettingsRow label="Langue" value="Français" /><SettingsRow label="Rôle" value="Livreur SYLAS" /></section>
        <section className="panel"><PanelTitle icon={Settings} title="Sécurité et préférences" /><div className="provider-settings-note"><ShieldCheck size={25} /><div><strong>Compte sécurisé</strong><p>Connectez-vous avec votre adresse e-mail et votre mot de passe. Les préférences avancées et la modification du mot de passe ne sont pas disponibles dans cette version.</p></div></div><Link className="button secondary provider-settings-link" to="/app/provider/aide">Contacter l’assistance <ArrowRight size={17} /></Link></section>
      </div>}

      {currentView === 'aide' && <div className="provider-help-grid">
        <section className="panel"><PanelTitle icon={LifeBuoy} title="Questions fréquentes" /><div className="provider-faq-list">
          <details><summary>Comment accepter une course ?</summary><p>Ouvrez « Mes courses », puis sélectionnez « Accepter » sur une demande en attente qui vous est attribuée.</p></details>
          <details><summary>Comment mettre à jour le statut d’une livraison ?</summary><p>Dans « Mes livraisons », démarrez la course acceptée. Une fois terminée, demandez la confirmation du client.</p></details>
          <details><summary>Où consulter la valeur de mes prestations ?</summary><p>La page « Mes revenus » additionne les montants des courses confirmées comme terminées. Les retraits ne sont pas gérés ici.</p></details>
          <details><summary>Comment mettre à jour mon profil ?</summary><p>Les informations affichées viennent du compte actuellement enregistré. Contactez l’assistance pour toute correction.</p></details>
        </div></section>
        <section className="panel provider-contact-panel"><PanelTitle icon={LifeBuoy} title="Nous contacter" /><p>Notre équipe peut vous aider pour votre compte ou une course.</p><a href="tel:+2290167891010">+229 01 67 89 10 10</a><a href="mailto:contact@sylas.bj?subject=Assistance%20livreur%20SYLAS">contact@sylas.bj</a><Link className="button primary" to="/contact">Ouvrir la page contact <ArrowRight size={17} /></Link></section>
      </div>}
    </div>
  );
}

function Metric({ icon: Icon, label, value, detail, to }: { icon: typeof Bike; label: string; value: string | number; detail: string; to?: string }) {
  const content = <><span className="provider-metric-icon"><Icon size={23} /></span><div><small>{label}</small><strong>{value}</strong><span>{detail}</span></div>{to && <ArrowRight className="provider-metric-arrow" size={18} />}</>;
  return to ? <Link className="provider-metric-card" to={to}>{content}</Link> : <article className="provider-metric-card">{content}</article>;
}

function PanelTitle({ icon: Icon, title, action, actionLabel }: { icon: typeof Bike; title: string; action?: string; actionLabel?: string }) {
  return <div className="provider-panel-title"><h2><Icon size={21} />{title}</h2>{action && <Link to={action}>{actionLabel} <ArrowRight size={15} /></Link>}</div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="provider-empty-state"><PackageCheck size={30} /><strong>{title}</strong><p>{text}</p></div>;
}

function ProviderJobCard({ job, updating, onTransition, compact = false }: { job: Appointment; updating: boolean; onTransition: (id: string, status: AppointmentStatus) => void; compact?: boolean }) {
  return <article className={compact ? 'provider-job-card compact' : 'provider-job-card'}>
    <div className="provider-job-heading"><div><strong>{job.serviceTitle}</strong><small>#{job.id} · Client : {job.customer}</small></div><StatusBadge status={job.status} /></div>
    <div className="provider-job-details"><span><MapPin size={15} />{job.address}</span><span><CalendarDays size={15} />{prettyDate(job.date)} · {job.time}</span></div>
    <div className="provider-job-footer"><strong>{money(job.amount)}</strong><div>
      {job.status === 'pending' && <><button className="button primary small" disabled={updating} onClick={() => onTransition(job.id, 'confirmed')}><Check size={15} />Accepter</button><button className="button danger small" disabled={updating} onClick={() => onTransition(job.id, 'cancelled')}>Refuser</button></>}
      {job.status === 'confirmed' && <><button className="button primary small" disabled={updating} onClick={() => onTransition(job.id, 'in_progress')}>Démarrer</button><button className="button danger small" disabled={updating} onClick={() => onTransition(job.id, 'cancelled')}>Annuler</button></>}
      {job.status === 'in_progress' && <button className="button primary small" disabled={updating} onClick={() => onTransition(job.id, 'completion_requested')}>Demander la confirmation</button>}
      {job.status === 'completion_requested' && <span className="provider-awaiting-confirmation">En attente du client</span>}
    </div></div>
  </article>;
}

function HistoryRow({ job }: { job: Appointment }) {
  return <article className="provider-history-row"><span className="provider-history-icon">{job.status === 'completed' ? <Check size={19} /> : <X size={19} />}</span><div><strong>{job.serviceTitle}</strong><small>{job.customer} · {job.address}</small><small>{prettyDate(job.date)} · {job.time}</small></div><strong>{money(job.amount)}</strong><StatusBadge status={job.status} /></article>;
}

function SettingsRow({ label, value }: { label: string; value: string }) {
  return <div className="provider-settings-row"><span>{label}</span><strong>{value}</strong></div>;
}
