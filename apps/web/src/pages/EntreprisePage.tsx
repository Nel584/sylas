import { ArrowRight, BadgeCheck, BarChart3, Building2, CalendarDays, CheckCircle2, Clock3, FileText, Headphones, MapPin, PackageCheck, Pencil, Phone, Save, ShieldCheck, Store, WalletCards } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import BrandName from '../components/BrandName';
import StatusBadge from '../components/StatusBadge';
import { apiRequest, mapEnterpriseProfile } from '../lib/api';
import { money, prettyDate } from '../lib/format';
import type { Appointment, EnterpriseProfile, Service } from '../lib/types';
import { useApp } from '../lib/useApp';

type EnterprisePageName = 'overview' | 'profile' | 'deliveries' | 'new-delivery' | 'tracking' | 'payments' | 'analytics';
type EditableProfileField = Exclude<keyof EnterpriseProfile, 'verified'>;

const activeStatuses = ['pending', 'confirmed', 'in_progress', 'completion_requested'];

const emptyProfile = (name = '', email = '', phone = '', city = ''): EnterpriseProfile => ({
  businessName: name,
  sector: '',
  rccm: '',
  foundedOn: '',
  description: '',
  phone,
  email,
  address: city,
  businessDays: '',
  opensAt: '',
  closesAt: '',
  website: '',
  logoUrl: '',
  coverUrl: '',
  verified: false,
});

const pageForPath = (pathname: string): EnterprisePageName => {
  if (pathname.endsWith('/profile')) return 'profile';
  if (pathname.endsWith('/deliveries/new')) return 'new-delivery';
  if (pathname.endsWith('/deliveries')) return 'deliveries';
  if (pathname.endsWith('/tracking')) return 'tracking';
  if (pathname.endsWith('/payments')) return 'payments';
  if (pathname.endsWith('/analytics')) return 'analytics';
  return 'overview';
};

const pageTitles: Record<EnterprisePageName, string> = {
  overview: 'Tableau de bord',
  profile: "Profil de l'entreprise",
  deliveries: 'Gestion des livraisons',
  'new-delivery': 'Créer une livraison',
  tracking: 'Suivi des livraisons',
  payments: 'Paiements et factures',
  analytics: 'Statistiques et rapports',
};

const statusNames: Record<string, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  in_progress: 'En cours',
  completion_requested: 'À confirmer',
  completed: 'Terminée',
  cancelled: 'Annulée',
};

const accountProgress = (profile: EnterpriseProfile) => {
  const completedFields = [
    profile.businessName,
    profile.sector,
    profile.rccm,
    profile.description,
    profile.phone,
    profile.email,
    profile.address,
    profile.businessDays,
    profile.opensAt && profile.closesAt,
  ].filter(Boolean).length;
  return Math.round((completedFields / 9) * 100);
};

export default function EnterprisePage() {
  const location = useLocation();
  const { user, appointments, services, loading, openBooking, showToast } = useApp();
  const page = pageForPath(location.pathname);
  const [profile, setProfile] = useState<EnterpriseProfile>(() => emptyProfile(user?.name, user?.email, user?.phone ?? '', user?.city));
  const [profileLoading, setProfileLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setProfileLoading(true);
      setError('');
      try {
        const result = await apiRequest<Record<string, unknown>>('/enterprise/profile');
        if (active) setProfile(mapEnterpriseProfile(result));
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Impossible de charger le profil de l’entreprise.');
      } finally {
        if (active) setProfileLoading(false);
      }
    };
    void loadProfile();
    return () => { active = false; };
  }, [user?.id]);

  const updateProfileField = (field: EditableProfileField, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const saved = await apiRequest<Record<string, unknown>>('/enterprise/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          business_name: profile.businessName,
          sector: profile.sector,
          rccm: profile.rccm,
          founded_on: profile.foundedOn || null,
          description: profile.description,
          phone: profile.phone,
          email: profile.email,
          address: profile.address,
          business_days: profile.businessDays,
          opens_at: profile.opensAt || null,
          closes_at: profile.closesAt || null,
          website: profile.website,
          logo_url: profile.logoUrl,
          cover_url: profile.coverUrl,
        }),
      });
      setProfile(mapEnterpriseProfile(saved));
      showToast('Les informations de votre entreprise ont été enregistrées.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer le profil de l’entreprise.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  const upcoming = appointments.filter((item) => activeStatuses.includes(item.status));
  const completed = appointments.filter((item) => item.status === 'completed');
  const completedValue = completed.reduce((total, item) => total + item.amount, 0);
  const progress = accountProgress(profile);
  const initials = profile.businessName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'EN';

  const renderProfile = () => (
    <div className="enterprise-profile-page">
      <section className="enterprise-profile-hero">
        {profile.coverUrl && !coverFailed
          ? <img className="enterprise-cover-image" src={profile.coverUrl} alt="" onError={() => setCoverFailed(true)} />
          : <div className="enterprise-cover-placeholder" />}
        <div className="enterprise-company-logo">
          {profile.logoUrl && !logoFailed
            ? <img src={profile.logoUrl} alt={`Logo ${profile.businessName}`} onError={() => setLogoFailed(true)} />
            : <span>{initials}</span>}
        </div>
        <div className="enterprise-hero-copy">
          <div className="enterprise-name-line"><h2>{profile.businessName || user.name}</h2>{profile.verified && <BadgeCheck aria-label="Entreprise vérifiée" />}</div>
          <span className={profile.verified ? 'enterprise-verified' : 'enterprise-unverified'}><CheckCircle2 size={15} /> {profile.verified ? 'Entreprise vérifiée' : 'Compte entreprise'}</span>
          <p>Votre activité, notre priorité.</p>
        </div>
        <button className="enterprise-change-photo" type="button" onClick={() => document.querySelector<HTMLInputElement>('#enterprise-cover-url input')?.focus()}><Pencil size={15} /> Modifier la photo</button>
      </section>

      <form className="enterprise-profile-form" onSubmit={(event) => void saveProfile(event)}>
        <section className="enterprise-info-card enterprise-general-card">
          <h2><Building2 /> Informations générales</h2>
          <div className="enterprise-general-grid">
            <label>Nom de l’entreprise <span>*</span><input required maxLength={140} value={profile.businessName} onChange={(event) => updateProfileField('businessName', event.target.value)} /></label>
            <label>Secteur d’activité <span>*</span><select required value={profile.sector} onChange={(event) => updateProfileField('sector', event.target.value)}><option value="">Choisir un secteur</option><option>Pharmacie</option><option>Commerce</option><option>Restauration</option><option>Commerce en ligne</option><option>Santé</option><option>Services</option><option>Autre</option></select></label>
            <label>Numéro RCCM <span>*</span><input required maxLength={80} value={profile.rccm} onChange={(event) => updateProfileField('rccm', event.target.value)} placeholder="Ex. RCCM-12345-BN" /></label>
            <label>Date de création<input type="date" value={profile.foundedOn} onChange={(event) => updateProfileField('foundedOn', event.target.value)} /></label>
            <label className="enterprise-description-field">Description<textarea maxLength={500} rows={3} value={profile.description} onChange={(event) => updateProfileField('description', event.target.value)} placeholder="Présentez brièvement votre entreprise et ses activités." /><small>{profile.description.length}/500</small></label>
          </div>
          <div className="enterprise-image-fields">
            <label id="enterprise-logo-url">URL du logo<input type="url" maxLength={200} value={profile.logoUrl} onChange={(event) => { setLogoFailed(false); updateProfileField('logoUrl', event.target.value); }} placeholder="https://exemple.com/logo.png" /></label>
            <label id="enterprise-cover-url">URL de la photo de couverture<input type="url" maxLength={200} value={profile.coverUrl} onChange={(event) => { setCoverFailed(false); updateProfileField('coverUrl', event.target.value); }} placeholder="https://exemple.com/photo.jpg" /></label>
          </div>
        </section>

        <div className="enterprise-profile-columns">
          <section className="enterprise-info-card">
            <h2><Phone /> Coordonnées</h2>
            <label>Téléphone principal <span>*</span><input required type="tel" maxLength={16} value={profile.phone} onChange={(event) => updateProfileField('phone', event.target.value)} placeholder="+229..." /></label>
            <label>E-mail professionnel <span>*</span><input required type="email" maxLength={254} value={profile.email} onChange={(event) => updateProfileField('email', event.target.value)} placeholder="contact@entreprise.bj" /></label>
            <label>Adresse du siège <span>*</span><textarea required maxLength={500} rows={2} value={profile.address} onChange={(event) => updateProfileField('address', event.target.value)} placeholder="Adresse, ville, pays" /></label>
          </section>
          <section className="enterprise-info-card">
            <h2><Building2 /> Informations commerciales</h2>
            <label>Jours d’activité<input maxLength={100} value={profile.businessDays} onChange={(event) => updateProfileField('businessDays', event.target.value)} placeholder="Ex. Lundi - Samedi" /></label>
            <div className="enterprise-hours-row"><label>Ouverture<input type="time" value={profile.opensAt} onChange={(event) => updateProfileField('opensAt', event.target.value)} /></label><label>Fermeture<input type="time" value={profile.closesAt} onChange={(event) => updateProfileField('closesAt', event.target.value)} /></label></div>
            <label>Site web (facultatif)<input type="url" maxLength={200} value={profile.website} onChange={(event) => updateProfileField('website', event.target.value)} placeholder="https://www.entreprise.bj" /></label>
          </section>
          <section className="enterprise-info-card enterprise-account-status">
            <h2><ShieldCheck /> Statut du compte</h2>
            <div className={user.isActive ? 'enterprise-account-active' : 'enterprise-account-inactive'}><CheckCircle2 size={19} /> {user.isActive ? 'Compte actif' : 'Compte désactivé'}</div>
            <p>{user.isActive ? 'Votre compte est actif et vous pouvez continuer à utiliser nos services.' : 'Contactez notre assistance pour réactiver votre compte.'}</p>
            <div className="enterprise-profile-progress"><span>Profil complété</span><strong>{progress}%</strong><i><b style={{ width: `${progress}%` }} /></i></div>
          </section>
          <section className="enterprise-info-card enterprise-profile-actions">
            <h2><Building2 /> Actions disponibles</h2>
            <button type="submit" className="button primary" disabled={saving || profileLoading}><Save size={18} /> {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}</button>
            <Link className="button secondary" to="/app/enterprise/analytics"><BarChart3 size={18} /> Voir mes statistiques</Link>
            <Link className="button secondary" to="/contact"><Headphones size={18} /> Contacter le support</Link>
          </section>
        </div>
      </form>
    </div>
  );

  const renderDeliveries = (rows: Appointment[], heading: string, emptyTitle: string, showCreate = true) => (
    <section className="enterprise-info-card enterprise-delivery-table">
      <div className="enterprise-section-heading"><div><h2><PackageCheck /> {heading}</h2><p>{rows.length} livraison{rows.length === 1 ? '' : 's'}</p></div>{showCreate && <Link className="button primary small" to="/app/enterprise/deliveries/new">Créer une livraison</Link>}</div>
      {rows.length ? <div className="table-wrap"><table><thead><tr><th>Livraison</th><th>Adresse</th><th>Date</th><th>Statut</th><th>Montant</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><strong>{item.serviceTitle}</strong><small>{item.id.slice(0, 8)}</small></td><td>{item.address}</td><td>{prettyDate(item.date)}<small>{item.time}</small></td><td><StatusBadge status={item.status} /></td><td>{money(item.amount)}</td></tr>)}</tbody></table></div> : <div className="enterprise-empty-state"><PackageCheck /><strong>{emptyTitle}</strong><span>Vos livraisons apparaîtront ici dès votre première demande.</span>{showCreate && <Link className="button primary small" to="/app/enterprise/deliveries/new">Créer une livraison</Link>}</div>}
    </section>
  );

  const renderOverview = () => (
    <div className="enterprise-overview">
      <div className="enterprise-welcome">
        <div><span className="eyebrow">Espace entreprise <BrandName /></span><h2>Bonjour, {profile.businessName || user.name}.</h2><p>Gérez votre profil et suivez les livraisons de votre entreprise en toute simplicité.</p></div>
        <Link className="button primary" to="/app/enterprise/deliveries/new"><PackageCheck size={18} /> Créer une livraison</Link>
      </div>
      {!profileLoading && progress < 100 && <div className="enterprise-profile-reminder"><Building2 /><div><strong>Complétez le profil de votre entreprise</strong><span>Ajoutez vos coordonnées et informations commerciales pour finaliser votre espace.</span></div><Link to="/app/enterprise/profile">Compléter <ArrowRight size={16} /></Link></div>}
      <div className="enterprise-metrics">
        <div className="enterprise-metric"><span><PackageCheck /></span><div><small>Livraisons au total</small><strong>{appointments.length}</strong><em>{upcoming.length} en cours</em></div></div>
        <div className="enterprise-metric"><span><CheckCircle2 /></span><div><small>Livraisons terminées</small><strong>{completed.length}</strong><em>Historique de votre entreprise</em></div></div>
        <div className="enterprise-metric"><span><WalletCards /></span><div><small>Montant des livraisons terminées</small><strong>{money(completedValue)}</strong><em>{completed.length} opération{completed.length === 1 ? '' : 's'}</em></div></div>
      </div>
      {renderDeliveries(upcoming.slice(0, 5), 'Livraisons récentes', 'Aucune livraison récente')}
      <div className="enterprise-quick-links"><Link to="/app/enterprise/profile"><Building2 /><span><strong>Profil entreprise</strong><small>Mettre à jour vos informations</small></span><ArrowRight /></Link><Link to="/app/enterprise/analytics"><BarChart3 /><span><strong>Statistiques</strong><small>Consulter votre activité</small></span><ArrowRight /></Link><Link to="/contact"><Headphones /><span><strong>Besoin d’aide ?</strong><small>Contacter notre équipe</small></span><ArrowRight /></Link></div>
    </div>
  );

  const renderNewDelivery = () => (
    <section className="enterprise-create-delivery">
      <div className="enterprise-page-intro"><span className="eyebrow">Services disponibles</span><h2>Choisissez un service pour votre livraison</h2><p>Votre demande sera associée au compte de l’entreprise {profile.businessName || user.name}.</p></div>
      {loading ? <div className="enterprise-empty-state">Chargement des services…</div> : services.length ? <div className="service-grid compact-grid">{services.filter((service: Service) => service.isActive).map((service) => <div key={service.id} className="enterprise-service-choice"><div className="service-card compact"><div className="service-image-wrap"><img src={service.image} alt="" className="service-image" /></div><div className="service-card-body"><div className="service-provider">{service.provider}</div><h3>{service.title}</h3><div className="service-meta"><span><MapPin size={15} /> {service.city}</span></div><div className="service-card-footer"><div><small>Tarif</small><strong>{money(service.price)}</strong></div><button className="button primary small" onClick={() => openBooking(service)}>Choisir</button></div></div></div></div>)}</div> : <div className="enterprise-empty-state"><Store /><strong>Aucun service disponible pour le moment</strong><Link to="/tarifs#tarifs-services">Consulter le catalogue public</Link></div>}
    </section>
  );

  const renderPayments = () => (
    <section className="enterprise-info-card enterprise-delivery-table">
      <div className="enterprise-section-heading"><div><h2><WalletCards /> Historique des paiements</h2><p>Montants liés aux livraisons terminées.</p></div></div>
      {completed.length ? <div className="table-wrap"><table><thead><tr><th>Livraison</th><th>Date</th><th>Montant</th><th>État</th></tr></thead><tbody>{completed.map((item) => <tr key={item.id}><td><strong>{item.serviceTitle}</strong><small>{item.id.slice(0, 8)}</small></td><td>{prettyDate(item.date)}</td><td>{money(item.amount)}</td><td><span className="enterprise-payment-status"><CheckCircle2 size={15} /> Terminée</span></td></tr>)}</tbody></table></div> : <div className="enterprise-empty-state"><FileText /><strong>Aucun paiement à afficher</strong><span>Les livraisons terminées apparaîtront ici. Les factures seront disponibles lorsqu’elles seront générées par la plateforme.</span></div>}
    </section>
  );

  const renderAnalytics = () => {
    const statusCounts = ['pending', 'confirmed', 'in_progress', 'completion_requested', 'completed', 'cancelled'].map((status) => ({
      status,
      count: appointments.filter((item) => item.status === status).length,
    }));
    const highestCount = Math.max(1, ...statusCounts.map((item) => item.count));
    return <div className="enterprise-analytics">
      <div className="enterprise-metrics">
        <div className="enterprise-metric"><span><PackageCheck /></span><div><small>Livraisons totales</small><strong>{appointments.length}</strong><em>Tous les statuts confondus</em></div></div>
        <div className="enterprise-metric"><span><CheckCircle2 /></span><div><small>Taux de réussite</small><strong>{appointments.length ? `${Math.round((completed.length / appointments.length) * 100)}%` : '0%'}</strong><em>{completed.length} livraisons terminées</em></div></div>
        <div className="enterprise-metric"><span><WalletCards /></span><div><small>Valeur des livraisons terminées</small><strong>{money(completedValue)}</strong><em>Total des services terminés</em></div></div>
      </div>
      <section className="enterprise-info-card enterprise-status-chart"><h2><BarChart3 /> Répartition des livraisons</h2>{statusCounts.map(({ status, count }) => <div className="enterprise-chart-row" key={status}><span>{statusNames[status]}</span><i><b style={{ width: `${(count / highestCount) * 100}%` }} /></i><strong>{count}</strong></div>)}</section>
    </div>;
  };

  let content;
  if (page === 'profile') content = renderProfile();
  else if (page === 'deliveries') content = renderDeliveries(appointments, 'Toutes les livraisons', 'Aucune livraison trouvée');
  else if (page === 'new-delivery') content = renderNewDelivery();
  else if (page === 'tracking') content = renderDeliveries(upcoming, 'Livraisons en cours', 'Aucune livraison en cours', false);
  else if (page === 'payments') content = renderPayments();
  else if (page === 'analytics') content = renderAnalytics();
  else content = renderOverview();

  return (
    <div className="enterprise-dashboard">
      <div className="enterprise-page-heading">
        <div><span className="eyebrow">Espace Entreprise <BrandName /></span><h1>{pageTitles[page]}</h1></div>
        <div className="enterprise-heading-date"><CalendarDays size={16} /> {new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
      </div>
      {error && <div className="auth-error enterprise-error" role="alert">{error}</div>}
      {profileLoading && page !== 'new-delivery' ? <div className="enterprise-info-card enterprise-profile-loading"><Clock3 /> Chargement du profil de votre entreprise…</div> : content}
    </div>
  );
}
