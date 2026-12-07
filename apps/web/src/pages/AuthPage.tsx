import { ArrowRight, BadgeCheck, Bike, Building2, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Store, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import BrandName from '../components/BrandName';
import { useApp } from '../lib/useApp';
import { dashboardPathFor } from '../lib/roles';
import type { Role } from '../lib/types';

type AccountRole = 'customer' | 'provider' | 'enterprise';

export default function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isRegister = location.pathname === '/register';
  const { user, login, register } = useApp();
  const nextPath = params.get('next');
  const authSwitchPath = `${isRegister ? '/login' : '/register'}${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ''}`;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const requestedRole = params.get('role') === 'provider' || params.get('role') === 'enterprise'
    ? params.get('role') as AccountRole
    : 'customer';
  const [form, setForm] = useState({ name: '', email: '', role: requestedRole as AccountRole });

  useEffect(() => {
    setForm((current) => ({ ...current, role: requestedRole }));
    setError('');
  }, [isRegister, requestedRole]);

  if (user) return <Navigate to={dashboardPathFor(user.role)} replace />;

  const destination = (role: Role) => {
    if (['/app/customer/create', '/app/enterprise/deliveries/new', '/app/admin/deliveries/new'].includes(nextPath ?? '')) {
      if (role === 'enterprise') return '/app/enterprise/deliveries/new';
      if (role === 'admin') return '/app/admin/deliveries/new';
      if (role === 'customer') return '/app/customer/create';
      return dashboardPathFor(role);
    }
    if (nextPath?.startsWith('/')) return nextPath;
    return dashboardPathFor(role);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const activeUser = isRegister
        ? await register({
          email: form.email,
          password,
          role: form.role,
          ...(form.role === 'enterprise' ? { name: form.name } : {}),
        })
        : await login({ email: form.email, password });
      navigate(destination(activeUser.role));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : isRegister ? 'Impossible de créer votre compte.' : 'Impossible de se connecter.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-page sylas-auth-page">
      <div className="container auth-grid sylas-auth-grid">
        <div className="auth-story sylas-auth-story">
          <span className="eyebrow"><ShieldCheck size={16} /> Bienvenue chez <BrandName /></span>
          <h1>{isRegister ? <>Bienvenue sur <BrandName />.</> : 'Bienvenue chez Sylas.'}</h1>
          <p>{isRegister ? 'Créez votre compte et accédez directement à votre espace.' : <>Connectez-vous à votre espace <BrandName /> avec votre adresse e-mail et votre mot de passe.</>}</p>
          <div className="auth-points"><div><BadgeCheck /><span>Livraisons sécurisées</span></div><div><BadgeCheck /><span>Paiements rapides</span></div><div><BadgeCheck /><span>Assistance 24/7</span></div></div>
          <img src="/images/sylas-home-courier.png" alt="Livreur Sylas" />
        </div>
        <div className="auth-card sylas-auth-card">
          <div className="auth-card-heading"><span className="auth-icon"><UserRound /></span><div><h2>{isRegister ? 'Créer un compte' : 'Connexion à votre compte'}</h2><p>{isRegister ? 'Choisissez votre type de compte et renseignez vos coordonnées.' : 'Entrez votre e-mail et votre mot de passe.'}</p></div></div>
          {isRegister && <div className="sylas-account-types" aria-label="Type de compte">
            <button type="button" className={form.role === 'customer' ? 'active' : ''} aria-pressed={form.role === 'customer'} onClick={() => setForm({ ...form, role: 'customer' })}><UserRound /><span><strong>Particulier</strong><small>Pour vos livraisons du quotidien</small></span><ArrowRight /></button>
            <button type="button" className={form.role === 'provider' ? 'active' : ''} aria-pressed={form.role === 'provider'} onClick={() => setForm({ ...form, role: 'provider' })}><Store /><span><strong>Livreur / Marchand</strong><small>Pour développer votre activité</small></span><ArrowRight /></button>
            <button type="button" className={form.role === 'enterprise' ? 'active' : ''} aria-pressed={form.role === 'enterprise'} onClick={() => setForm({ ...form, role: 'enterprise' })}><Building2 /><span><strong>Entreprise</strong><small>Pour organiser vos livraisons professionnelles</small></span><ArrowRight /></button>
          </div>}
          <form onSubmit={submit}>
            {isRegister && form.role === 'enterprise' && <label>Nom de l’entreprise<div className="auth-input"><UserRound size={18} /><input required minLength={2} maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Nom de votre entreprise" autoComplete="organization" /></div></label>}
            <label>Adresse e-mail<div className="auth-input"><Mail size={18} /><input required type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="vous@exemple.com" autoComplete="email" /></div></label>
            <label>Mot de passe<div className="auth-input"><LockKeyhole size={18} /><input required minLength={8} maxLength={128} type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isRegister ? '8 caractères minimum' : 'Votre mot de passe'} autoComplete={isRegister ? 'new-password' : 'current-password'} /><button type="button" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
            {isRegister && <p className="auth-onboarding-note">Les détails professionnels et documents pourront être ajoutés depuis votre espace après l’inscription.</p>}
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button className="button primary full large" disabled={loading}>{loading ? 'Veuillez patienter…' : isRegister ? 'Créer mon compte et accéder à mon espace' : 'Se connecter'} <ArrowRight size={18} /></button>
            {!isRegister && <div className="sylas-forgot-password"><Link to="/mot-de-passe-oublie">Mot de passe oublié ?</Link></div>}
          </form>
          <div className="auth-switch">{isRegister ? 'Vous avez déjà un compte ?' : 'Vous n’avez pas encore de compte ?'} <Link to={authSwitchPath}>{isRegister ? 'Se connecter' : <>Rejoindre <BrandName /></>}</Link></div>
          {!isRegister && <p className="sylas-join-driver">Vous souhaitez livrer avec nous ? <Link to="/register?role=provider"><Bike size={15} /> Devenir livreur</Link></p>}
        </div>
      </div>
    </section>
  );
}
