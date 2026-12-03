import { ArrowRight, BadgeCheck, Bike, Building2, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Store, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import BrandName from '../components/BrandName';
import { useApp } from '../lib/useApp';
import { dashboardPathFor } from '../lib/roles';
import type { Role } from '../lib/types';

export default function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isRegister = location.pathname === '/register';
  const { user, login, register, loginDemo } = useApp();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestedRole = params.get('role') === 'provider' || params.get('role') === 'enterprise' ? params.get('role') as 'provider' | 'enterprise' : 'customer';
  const [form, setForm] = useState({ name: '', email: '', identifier: '', phone: '', password: '', role: requestedRole as 'customer' | 'provider' | 'enterprise', city: 'Cotonou' });

  useEffect(() => {
    setForm((current) => ({ ...current, role: requestedRole }));
  }, [requestedRole]);

  if (user) return <Navigate to={dashboardPathFor(user.role)} replace />;

  const destination = (role: Role) => {
    const next = params.get('next');
    if (next?.startsWith('/')) return next;
    return dashboardPathFor(role);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const activeUser = isRegister
        ? await register({ ...form, phone: form.phone || undefined })
        : await login({ email: form.identifier, password: form.password });
      navigate(destination(activeUser.role));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de continuer.');
    } finally {
      setLoading(false);
    }
  };

  const loginDemoAs = async (role: Exclude<Role, 'enterprise'>) => {
    setError('');
    setLoading(true);
    try {
      const activeUser = await loginDemo(role);
      navigate(dashboardPathFor(activeUser.role));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La connexion de démonstration a échoué.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-page sylas-auth-page">
      <div className="container auth-grid sylas-auth-grid">
        <div className="auth-story sylas-auth-story">
          <span className="eyebrow"><ShieldCheck size={16} /> Bienvenue chez <BrandName /></span>
          <h1>{isRegister ? <>Bienvenue sur <BrandName />.</> : 'Bonjour, livreur !'}</h1>
          <p>{isRegister ? 'Créez votre compte et profitez d’un service de livraison rapide, sécurisé et partout au Bénin.' : <>Connectez-vous à votre espace <BrandName /> et gérez vos livraisons.</>}</p>
          <div className="auth-points"><div><BadgeCheck /><span>Livraisons sécurisées</span></div><div><BadgeCheck /><span>Paiements rapides</span></div><div><BadgeCheck /><span>Assistance 24/7</span></div></div>
          <img src="/images/sylas-home-courier.png" alt="Livreur Sylas" />
        </div>
        <div className="auth-card sylas-auth-card">
          <div className="auth-card-heading"><span className="auth-icon"><UserRound /></span><div><h2>{isRegister ? 'Créez votre compte' : 'Connexion à votre compte'}</h2><p>{isRegister ? 'Choisissez le compte adapté à votre profil.' : 'Accédez à votre espace en toute sécurité.'}</p></div></div>
          {isRegister && <div className="sylas-account-types" aria-label="Type de compte">
            <button type="button" className={form.role === 'customer' ? 'active' : ''} aria-pressed={form.role === 'customer'} onClick={() => setForm({ ...form, role: 'customer' })}><UserRound /><span><strong>Particulier</strong><small>Pour vos livraisons du quotidien</small></span><ArrowRight /></button>
            <button type="button" className={form.role === 'provider' ? 'active' : ''} aria-pressed={form.role === 'provider'} onClick={() => setForm({ ...form, role: 'provider' })}><Store /><span><strong>Livreur / Marchand</strong><small>Pour développer votre activité</small></span><ArrowRight /></button>
            <button type="button" className={form.role === 'enterprise' ? 'active' : ''} aria-pressed={form.role === 'enterprise'} onClick={() => setForm({ ...form, role: 'enterprise' })}><Building2 /><span><strong>Entreprise</strong><small>Pour organiser vos livraisons professionnelles</small></span><ArrowRight /></button>
          </div>}
          <form onSubmit={submit}>
            {isRegister && <label>{form.role === 'enterprise' ? 'Nom de l’entreprise' : 'Nom complet'}<div className="auth-input"><UserRound size={18} /><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={form.role === 'enterprise' ? 'Votre entreprise' : 'Votre nom complet'} autoComplete="name" /></div></label>}
            <label>{isRegister ? 'Adresse e-mail' : 'Adresse e-mail ou téléphone'}<div className="auth-input"><Mail size={18} /><input required type={isRegister ? 'email' : 'text'} value={isRegister ? form.email : form.identifier} onChange={(event) => setForm({ ...form, [isRegister ? 'email' : 'identifier']: event.target.value })} placeholder={isRegister ? 'vous@exemple.com' : 'vous@exemple.com ou +229…'} autoComplete={isRegister ? 'email' : 'username'} /></div></label>
            {isRegister && <label>Téléphone <span className="auth-optional">(facultatif, format international)</span><div className="auth-input"><Bike size={18} /><input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+2290123456789" autoComplete="tel" /></div></label>}
            <label>Mot de passe<div className="auth-input"><LockKeyhole size={18} /><input required minLength={8} type={showPassword ? 'text' : 'password'} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="8 caractères minimum" autoComplete={isRegister ? 'new-password' : 'current-password'} /><button type="button" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
            {isRegister && <label>Ville<select className="sylas-city-select" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })}><option>Cotonou</option><option>Porto-Novo</option><option>Abomey-Calavi</option><option>Parakou</option></select></label>}
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button className="button primary full large" disabled={loading}>{loading ? 'Veuillez patienter…' : isRegister ? 'Créer mon compte' : 'Se connecter'} <ArrowRight size={18} /></button>
            {!isRegister && <div className="sylas-forgot-password"><Link to="/mot-de-passe-oublie">Mot de passe oublié ?</Link></div>}
          </form>
          <div className="auth-switch">{isRegister ? 'Vous avez déjà un compte ?' : 'Vous n’avez pas encore de compte ?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Se connecter' : <>Rejoindre <BrandName /></>}</Link></div>
          {!isRegister && <p className="sylas-join-driver">Vous souhaitez livrer avec nous ? <Link to="/register?role=provider"><Bike size={15} /> Devenir livreur</Link></p>}
          <details className="sylas-demo-access"><summary>Accès de démonstration</summary><div className="demo-buttons"><button disabled={loading} onClick={() => void loginDemoAs('customer')}>Particulier</button><button disabled={loading} onClick={() => void loginDemoAs('provider')}>Partenaire</button><button disabled={loading} onClick={() => void loginDemoAs('admin')}>Admin</button></div></details>
        </div>
      </div>
    </section>
  );
}
