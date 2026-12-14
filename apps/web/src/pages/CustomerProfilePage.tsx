import { Check, UserRound } from 'lucide-react';
import { useState } from 'react';
import AccountInfoForm, { EditAccountInfoButton } from '../components/AccountInfoForm';
import { mobileMoneyOperators, preferredOperatorKey } from '../lib/paymentOptions';
import { useApp } from '../lib/useApp';
import type { MobileMoneyOperator } from '../lib/types';

export default function CustomerProfilePage() {
  const { user } = useApp();
  const [preferredOperator, setPreferredOperator] = useState<MobileMoneyOperator | ''>(() => {
    const saved = localStorage.getItem(preferredOperatorKey);
    return mobileMoneyOperators.some((operator) => operator.id === saved) ? saved as MobileMoneyOperator : '';
  });
  const [saved, setSaved] = useState(false);
  const [editingInfo, setEditingInfo] = useState(false);
  if (!user) return null;

  const savePreference = () => {
    if (preferredOperator) localStorage.setItem(preferredOperatorKey, preferredOperator);
    else localStorage.removeItem(preferredOperatorKey);
    setSaved(true);
  };

  return <div className="dashboard-page customer-workspace-page">
    <div className="page-heading"><div><span className="eyebrow">Espace client</span><h1>Mon profil</h1><p>Consultez vos informations et choisissez votre opérateur préféré.</p></div></div>
    <section className="panel customer-profile-panel">
      <div className="customer-profile-heading"><span><UserRound size={25} /></span><div><h2>Informations du compte</h2><p>Les informations ci-dessous sont associées à votre compte Sylas.</p></div>{!editingInfo && <EditAccountInfoButton onClick={() => setEditingInfo(true)} />}</div>
      {editingInfo
        ? <AccountInfoForm user={user} onCancel={() => setEditingInfo(false)} onSaved={() => setEditingInfo(false)} />
        : <div className="customer-profile-fields"><div><small>Nom affiché</small><strong>{user.name}</strong></div><div><small>Adresse e-mail</small><strong>{user.email}</strong></div><div><small>Téléphone</small><strong>{user.phone || 'Non renseigné'}</strong></div><div><small>Ville</small><strong>{user.city || 'Non renseignée'}</strong></div><div><small>Type de compte</small><strong>{user.role === 'enterprise' ? 'Entreprise' : 'Particulier'}</strong></div></div>}
    </section>
    <section className="panel customer-profile-panel">
      <h2>Opérateur Mobile Money préféré</h2>
      <p>Ce choix sera proposé par défaut lors de votre prochaine demande. Vous pourrez le modifier à chaque livraison.</p>
      <label className="customer-preference-field"><span>Opérateur préféré</span><select value={preferredOperator} onChange={(event) => {
        setPreferredOperator(event.target.value as MobileMoneyOperator | '');
        setSaved(false);
      }}><option value="">Choisir à chaque paiement</option>{mobileMoneyOperators.map((operator) => <option key={operator.id} value={operator.id}>{operator.label}</option>)}</select></label>
      <button className="button primary" onClick={savePreference}><Check size={16} /> Enregistrer le choix</button>
      {saved && <p className="customer-profile-saved" role="status">Votre préférence a été enregistrée sur cet appareil.</p>}
    </section>
  </div>;
}
