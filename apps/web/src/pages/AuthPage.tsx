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
  const { user, login, requestAuthOtp, verifyAuthOtp } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [requestId, setRequestId] = useState('');
  const [phoneHint, setPhoneHint] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const requestedRole = params.get('role') === 'provider' || params.get('role') === 'enterprise'
    ? params.get('role') as AccountRole
    : 'customer';
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: requestedRole as AccountRole });
  const isCodeStep = Boolean(requestId);

  useEffect(() => {
    setForm((current) => ({ ...current, role: requestedRole }));
    setRequestId('');
    setPhoneHint(null);
    setCode('');
    setError('');
  }, [isRegister, requestedRole]);

  if (user) return <Navigate to={dashboardPathFor(user.role)} replace />;

  const destination = (role: Role) => {
    const next = params.get('next');
    if (next?.startsWith('/')) return next;
    return dashboardPathFor(role);
  };

  const sendRegistrationCode = async () => {
    setError('');
    setLoading(true);
    try {
      const request = await requestAuthOtp({
        flow: 'register',
        email: form.email,
        password,
        role: form.role,
        phone: form.phone,
        ...(form.role === 'customer' ? {} : { name: form.name }),
      });
      setRequestId(request.requestId);
      setPhoneHint(request.phoneHint);
      setCode('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’envoyer le code SMS.');
    } finally {
      setLoading(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!isRegister) {
      setLoading(true);
      try {
        const activeUser = await login({ email: form.email, password });
        navigate(destination(activeUser.role));
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Impossible de se connecter.');
      } finally {
        setLoading(false);
      }
      return;
    }
    if (!isCodeStep) {
      await sendRegistrationCode();
      return;
    }

    setLoading(true);
    try {
      const activeUser = await verifyAuthOtp(requestId, code);
      navigate(destination(activeUser.role));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de continuer.');
    } finally {
      setLoading(false);
    }
  };

  const changeEmail = () => {
    setRequestId('');
    setPhoneHint(null);
    setCode('');
    setError('');
  };

  return (
    <section className="auth-page sylas-auth-page">
      <div className="container auth-grid sylas-auth-grid">
        <div className="auth-story sylas-auth-story">
          <span className="eyebrow"><ShieldCheck size={16} /> Bienvenue chez <BrandName /></span>
          <h1>{isRegister ? <>Bienvenue sur <BrandName />.</> : 'Bienvenue chez Sylas.'}</h1>
          <p>{isRegister ? 'Créez votre espace et confirmez votre numéro par SMS.' : <>Connectez-vous à votre espace <BrandName /> avec votre adresse e-mail et votre mot de passe.</>}</p>
          <div className="auth-points"><div><BadgeCheck /><span>Livraisons sécurisées</span></div><div><BadgeCheck /><span>Paiements rapides</span></div><div><BadgeCheck /><span>Assistance 24/7</span></div></div>
          <img src="/images/sylas-home-courier.png" alt="Livreur Sylas" />
        </div>
        <div className="auth-card sylas-auth-card">
          <div className="auth-card-heading"><span className="auth-icon"><UserRound /></span><div><h2>{isCodeStep ? 'Vérifiez votre téléphone' : isRegister ? 'Créer un compte' : 'Connexion à votre compte'}</h2><p>{isCodeStep ? `Saisissez le code à 6 chiffres${phoneHint ? ` envoyé au ${phoneHint}` : ' envoyé par SMS'}.` : isRegister ? 'Choisissez votre type de compte et créez votre mot de passe.' : 'Entrez votre e-mail et votre mot de passe.'}</p></div></div>
          {isRegister && !isCodeStep && <div className="sylas-account-types" aria-label="Type de compte">
            <button type="button" className={form.role === 'customer' ? 'active' : ''} aria-pressed={form.role === 'customer'} onClick={() => setForm({ ...form, role: 'customer', name: '' })}><UserRound /><span><strong>Particulier</strong><small>Pour vos livraisons du quotidien</small></span><ArrowRight /></button>
            <button type="button" className={form.role === 'provider' ? 'active' : ''} aria-pressed={form.role === 'provider'} onClick={() => setForm({ ...form, role: 'provider' })}><Store /><span><strong>Livreur / Marchand</strong><small>Pour développer votre activité</small></span><ArrowRight /></button>
            <button type="button" className={form.role === 'enterprise' ? 'active' : ''} aria-pressed={form.role === 'enterprise'} onClick={() => setForm({ ...form, role: 'enterprise' })}><Building2 /><span><strong>Entreprise</strong><small>Pour organiser vos livraisons professionnelles</small></span><ArrowRight /></button>
          </div>}
          <form onSubmit={submit}>
            {!isCodeStep && isRegister && form.role !== 'customer' && <label>{form.role === 'enterprise' ? 'Nom de l’entreprise' : 'Nom complet'}<div className="auth-input"><UserRound size={18} /><input required minLength={2} maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={form.role === 'enterprise' ? 'Nom de votre entreprise' : 'Votre nom complet'} autoComplete="name" /></div></label>}
            {!isCodeStep && <label>Adresse e-mail<div className="auth-input"><Mail size={18} /><input required type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="vous@exemple.com" autoComplete="email" /></div></label>}
            {!isCodeStep && isRegister && <label>Numéro de téléphone <span className="auth-optional">(pour recevoir le code SMS)</span><div className="auth-input"><Bike size={18} /><input required type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+2290123456789" autoComplete="tel" /></div></label>}
            {!isCodeStep && <label>Mot de passe<div className="auth-input"><LockKeyhole size={18} /><input required minLength={8} maxLength={128} type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isRegister ? '8 caractères minimum' : 'Votre mot de passe'} autoComplete={isRegister ? 'new-password' : 'current-password'} /><button type="button" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>}
            {isCodeStep && <label>Code de vérification<div className="auth-input"><ShieldCheck size={18} /><input required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" /></div></label>}
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button className="button primary full large" disabled={loading}>{loading ? 'Veuillez patienter…' : isCodeStep ? 'Vérifier et créer mon compte' : isRegister ? 'Recevoir mon code SMS' : 'Se connecter'} <ArrowRight size={18} /></button>
            {!isRegister && !isCodeStep && <div className="sylas-forgot-password"><Link to="/mot-de-passe-oublie">Mot de passe oublié ?</Link></div>}
          </form>
          {isCodeStep && <div className="auth-switch"><button type="button" className="auth-link-button" disabled={loading} onClick={() => void sendRegistrationCode()}>Renvoyer le code</button><span> · </span><button type="button" className="auth-link-button" disabled={loading} onClick={changeEmail}>Modifier les informations</button></div>}
          {!isCodeStep && <div className="auth-switch">{isRegister ? 'Vous avez déjà un compte ?' : 'Vous n’avez pas encore de compte ?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Se connecter' : <>Rejoindre <BrandName /></>}</Link></div>}
          {!isRegister && !isCodeStep && <p className="sylas-join-driver">Vous souhaitez livrer avec nous ? <Link to="/register?role=provider"><Bike size={15} /> Devenir livreur</Link></p>}
        </div>
      </div>
    </section>
  );
}
