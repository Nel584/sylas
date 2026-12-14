import { Check, Pencil, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApp } from '../lib/useApp';
import type { User } from '../lib/types';

export function EditAccountInfoButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="button secondary small account-info-edit-button" onClick={onClick}><Pencil size={15} /> Modifier mes informations</button>;
}

export default function AccountInfoForm({ user, onSaved, onCancel }: { user: User; onSaved: () => void; onCancel: () => void }) {
  const { updateMyProfile, showToast } = useApp();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [city, setCity] = useState(user.city ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const trimmedPhone = phone.trim().replace(/[\s()-]/g, '');
      await updateMyProfile({
        name: name.trim(),
        email: email.trim(),
        phone: trimmedPhone,
        ...(city.trim() ? { city: city.trim() } : {}),
      });
      showToast('Vos informations ont été mises à jour.');
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer vos informations. Réessayez dans quelques instants.');
    } finally {
      setSaving(false);
    }
  };

  return <form className="account-info-edit-form" onSubmit={(event) => void save(event)}>
    <label>Nom<input required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /></label>
    <label>Adresse e-mail<input required type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
    <label>Téléphone<input type="tel" maxLength={16} pattern="\+[1-9][0-9]{7,14}" title="Saisissez un numéro au format international, par exemple +2290123456789, ou laissez ce champ vide." placeholder="+2290123456789" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
    <label>Ville<input maxLength={80} autoComplete="address-level2" placeholder="Ex. Cotonou" value={city} onChange={(event) => setCity(event.target.value)} /></label>
    <p className="account-info-edit-note">L’adresse e-mail est votre identifiant de connexion Sylas. Le type de compte ne peut pas être modifié ici.</p>
    {error && <p className="auth-error account-info-edit-error" role="alert">{error}</p>}
    <div className="account-info-edit-actions">
      <button type="submit" className="button primary small" disabled={saving}><Check size={15} /> {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}</button>
      <button type="button" className="button secondary small" onClick={onCancel} disabled={saving}><X size={15} /> Annuler</button>
    </div>
  </form>;
}
