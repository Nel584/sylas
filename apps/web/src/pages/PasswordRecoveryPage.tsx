import { ArrowLeft, ArrowRight, Bike, CheckCircle2, Clock3, Eye, EyeOff, Headphones, KeyRound, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import BrandName from '../components/BrandName';
import { apiRequest } from '../lib/api';
import { useApp } from '../lib/useApp';

type RecoveryStep = 'request' | 'verify' | 'reset' | 'success';

export default function PasswordRecoveryPage() {
  const { authenticated, logout } = useApp();
  const [step, setStep] = useState<RecoveryStep>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [requestId, setRequestId] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [expiresAt, setExpiresAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const passwordStrength = [
    password.length >= 8,
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length;

  useEffect(() => {
    if (step !== 'verify' || !expiresAt) return undefined;
    const updateCountdown = () => setSecondsLeft(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    updateCountdown();
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [expiresAt, step]);

  const requestCode = async (event?: FormEvent) => {
    event?.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await apiRequest<{ requestId: string; message: string }>('/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setRequestId(result.requestId);
      setNotice(result.message);
      setExpiresAt(Date.now() + 5 * 60 * 1000);
      setSecondsLeft(300);
      setStep('verify');
      setCode('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’envoyer la demande.');
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await apiRequest<{ resetToken: string }>('/auth/password-reset/verify', {
        method: 'POST',
        body: JSON.stringify({ requestId, code }),
      });
      setResetToken(result.resetToken);
      setStep('reset');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Code invalide ou expiré.');
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/auth/password-reset/complete', {
        method: 'POST',
        body: JSON.stringify({ requestId, resetToken, password }),
      });
      if (authenticated) logout();
      setPassword('');
      setConfirmation('');
      setResetToken('');
      setStep('success');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de modifier le mot de passe.');
    } finally {
      setLoading(false);
    }
  };

  const heading = {
    request: 'Récupérer votre compte',
    verify: 'Vérifiez votre adresse e-mail',
    reset: 'Choisissez un nouveau mot de passe',
    success: 'Mot de passe modifié !',
  }[step];

  return (
    <section className="password-recovery-page">
      <div className="password-recovery-card">
        <Link className="password-recovery-brand" to="/"><BrandName /></Link>
        <span className="password-recovery-icon">
          {step === 'success' ? <CheckCircle2 /> : step === 'verify' ? <Mail /> : step === 'reset' ? <KeyRound /> : <ShieldCheck />}
        </span>
        <h1>{heading}</h1>
        <p className="password-recovery-description">
          {step === 'request' && 'Saisissez l’adresse e-mail associée à votre compte. Nous vous enverrons un code à usage unique.'}
          {step === 'verify' && `Saisissez le code à 6 chiffres envoyé à ${email}. Il expire dans 5 minutes. Pensez à vérifier vos courriers indésirables.`}
          {step === 'reset' && 'Votre identité est vérifiée. Définissez un mot de passe sûr pour retrouver votre espace.'}
          {step === 'success' && 'Votre nouveau mot de passe est enregistré. Vous pouvez maintenant vous connecter à votre espace.'}
        </p>

        {step === 'request' && <form onSubmit={(event) => void requestCode(event)}>
          <label>Adresse e-mail<div className="password-recovery-input"><Mail size={18} /><input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="vous@exemple.com" /></div></label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="button primary full large" disabled={loading}>{loading ? 'Envoi en cours…' : 'Envoyer le code'} <ArrowRight size={18} /></button>
        </form>}

        {step === 'verify' && <form onSubmit={(event) => void verifyCode(event)}>
          <p className="password-recovery-notice" role="status">{notice}</p>
          <label>Code de vérification<div className="password-recovery-input password-recovery-code"><KeyRound size={18} /><input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" /></div></label>
          <p className="password-recovery-countdown" role="timer"><Clock3 size={17} /> Le code expire dans <strong>0{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</strong></p>
          {secondsLeft === 0 && <p className="password-recovery-expired" role="status">Ce code a expiré. Demandez-en un nouveau.</p>}
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="button primary full large" disabled={loading || code.length !== 6 || secondsLeft === 0}>{loading ? 'Vérification…' : 'Vérifier le code'} <ArrowRight size={18} /></button>
          <button className="password-recovery-secondary" type="button" disabled={loading} onClick={() => void requestCode()}>Renvoyer un code</button>
        </form>}

        {step === 'reset' && <form onSubmit={(event) => void resetPassword(event)}>
          <label>Nouveau mot de passe<div className="password-recovery-input"><LockKeyhole size={18} /><input required type={showPassword ? 'text' : 'password'} minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8 caractères minimum" /><button type="button" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
          <div className="password-recovery-strength" aria-live="polite"><strong>Niveau de sécurité</strong><span>{['À définir', 'Faible', 'Moyen', 'Bon', 'Fort', 'Excellent'][passwordStrength]}</span><div>{Array.from({ length: 5 }, (_, index) => <i key={index} className={index < passwordStrength ? 'active' : ''} />)}</div></div>
          <label>Confirmer le mot de passe<div className="password-recovery-input"><LockKeyhole size={18} /><input required type={showConfirmation ? 'text' : 'password'} minLength={8} maxLength={128} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Répétez le nouveau mot de passe" /><button type="button" aria-label={showConfirmation ? 'Masquer la confirmation' : 'Afficher la confirmation'} onClick={() => setShowConfirmation((value) => !value)}>{showConfirmation ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
          <p className="password-recovery-notice"><strong>Conseil :</strong> utilisez au moins 8 caractères et choisissez un mot de passe difficile à deviner.</p>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="button primary full large" disabled={loading}>{loading ? 'Modification…' : 'Enregistrer le mot de passe'} <ArrowRight size={18} /></button>
        </form>}

        {step === 'success' && <>
          <p className="password-recovery-notice"><strong>Pour votre sécurité :</strong> Ne communiquez jamais vos codes de vérification à une autre personne.</p>
          <Link className="button primary full large" to="/login">Se connecter <ArrowRight size={18} /></Link>
        </>}
        {step !== 'success' && <Link className="password-recovery-back" to="/login"><ArrowLeft size={16} /> Retour à la connexion</Link>}
      </div>
      <div className="password-recovery-trust">
        <span><ShieldCheck /><small>Vos données<br />sont en sécurité</small></span>
        <span><Bike /><small>Une livraison<br />rapide et fiable</small></span>
        <span><Headphones /><small>Un support<br />à votre écoute</small></span>
      </div>
    </section>
  );
}






