import { ClipboardList, HeartPulse, Pencil, RefreshCw, Trash2, Truck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiRequest, mapAdminUser } from '../lib/api';
import { money, prettyDate } from '../lib/format';
import { beninDateTime } from '../lib/trackingUtils';
import { useApp } from '../lib/useApp';
import type { AdminRecord, AdminRecordType, AdminUser } from '../lib/types';

type Field = { key: string; label: string; type?: 'text' | 'number' | 'date' | 'datetime-local' | 'select' | 'textarea'; required?: boolean; options?: Array<[string, string]>; step?: string };
const recordTypes: Array<{ id: AdminRecordType; label: string; section: string }> = [
  { id: 'incident', label: 'Incident', section: 'Incidents' },
  { id: 'expense', label: 'Dépense', section: 'Finances' },
  { id: 'invoice_payment', label: 'Facture / paiement', section: 'Finances' },
  { id: 'complaint', label: 'Plainte', section: 'Clients' },
  { id: 'rating', label: 'Évaluation', section: 'Clients' },
  { id: 'churn', label: 'Départ client', section: 'Clients' },
  { id: 'vehicle', label: 'Véhicule', section: 'Véhicules' },
  { id: 'vehicle_maintenance', label: 'Entretien véhicule', section: 'Véhicules' },
  { id: 'absence', label: 'Absence', section: 'Équipe' },
  { id: 'compensation', label: 'Rémunération', section: 'Équipe' },
  { id: 'corrective_action', label: 'Action corrective', section: 'Actions' },
];

const fieldsByType: Record<AdminRecordType, Field[]> = {
  incident: [
    { key: 'kind', label: 'Type d’incident', type: 'select', required: true, options: [['accident', 'Accident'], ['panne', 'Panne'], ['colis_endommage', 'Colis endommagé'], ['client_absent', 'Client absent'], ['autre', 'Autre'], ['circulation', 'Circulation (ancien registre)'], ['wrong_address', 'Adresse incorrecte (ancien registre)'], ['damaged', 'Colis endommagé (ancien registre)'], ['dispute', 'Dispute (ancien registre)'], ['other', 'Autre (ancien registre)']] },
    { key: 'started_at', label: 'Début', type: 'datetime-local', required: true }, { key: 'ended_at', label: 'Fin', type: 'datetime-local' },
    { key: 'vehicle', label: 'Véhicule / immatriculation' }, { key: 'description', label: 'Description de l’incident', type: 'textarea' }, { key: 'consequence', label: 'Conséquence client / livraison', type: 'textarea' },
    { key: 'cost', label: 'Coût associé (FCFA)', type: 'number', step: '1' }, { key: 'solution', label: 'Solution apportée', type: 'textarea' },
    { key: 'cause', label: 'Cause', type: 'textarea' }, { key: 'cause_confidence', label: 'Niveau de certitude', type: 'select', options: [['confirmed', 'Confirmée'], ['suspected', 'Supposée'], ['unknown', 'À déterminer']] },
  ],
  expense: [
    { key: 'category', label: 'Catégorie', type: 'select', required: true, options: [['remuneration', 'Rémunérations'], ['commission', 'Commissions'], ['fuel', 'Carburant'], ['repair', 'Réparations'], ['refund', 'Remboursements'], ['fixed', 'Frais fixes'], ['other', 'Autre']] },
    { key: 'amount', label: 'Montant (FCFA)', type: 'number', required: true, step: '1' }, { key: 'date', label: 'Date', type: 'date', required: true }, { key: 'description', label: 'Détail', type: 'textarea' }, { key: 'vehicle', label: 'Véhicule concerné' },
  ],
  invoice_payment: [
    { key: 'billed_amount', label: 'Montant facturé (FCFA)', type: 'number', required: true, step: '1' }, { key: 'paid_amount', label: 'Montant encaissé (FCFA)', type: 'number', required: true, step: '1' },
    { key: 'date', label: 'Date de facturation', type: 'date', required: true }, { key: 'paid_date', label: 'Date d’encaissement', type: 'date' }, { key: 'due_date', label: 'Échéance', type: 'date' },
    { key: 'payment_method', label: 'Mode de paiement', type: 'select', options: [['cash', 'Espèces'], ['bank', 'Virement'], ['other', 'Autre'], ['mobile_money', 'Mobile Money déjà enregistré']] }, { key: 'reference', label: 'Référence de paiement' },
  ],
  complaint: [
    { key: 'reason', label: 'Motif', type: 'select', required: true, options: [['delay', 'Retard'], ['price', 'Prix'], ['bad_experience', 'Mauvaise expérience'], ['damaged', 'Colis abîmé'], ['other', 'Autre']] },
    { key: 'status', label: 'Suivi', type: 'select', required: true, options: [['new', 'Nouvelle'], ['in_progress', 'En cours'], ['resolved', 'Résolue']] }, { key: 'response', label: 'Réponse apportée', type: 'textarea' },
    { key: 'resolution_hours', label: 'Délai de résolution (heures)', type: 'number', step: '0.1' }, { key: 'refund', label: 'Remboursement (FCFA)', type: 'number', step: '1' },
  ],
  rating: [{ key: 'rating', label: 'Note (1 à 5)', type: 'number', required: true, step: '0.1' }, { key: 'review_count', label: 'Nombre d’avis', type: 'number', required: true, step: '1' }, { key: 'comment', label: 'Commentaire', type: 'textarea' }],
  churn: [
    { key: 'reason', label: 'Motif connu', type: 'select', required: true, options: [['delay', 'Retards'], ['price', 'Prix'], ['bad_experience', 'Mauvaise expérience'], ['damaged', 'Colis abîmé'], ['other', 'Autre'], ['unknown', 'Inconnu']] },
    { key: 'details', label: 'Précision facultative', type: 'textarea' }, { key: 'last_order_date', label: 'Date de dernière commande connue', type: 'date' },
  ],
  vehicle: [
    { key: 'registration', label: 'Immatriculation / identifiant', required: true }, { key: 'make_model', label: 'Marque et modèle' },
    { key: 'state', label: 'État', type: 'select', options: [['good', 'Bon'], ['maintenance', 'Entretien requis'], ['repair', 'En réparation'], ['immobilized', 'Immobilisé']] },
    { key: 'availability', label: 'Disponibilité', type: 'select', required: true, options: [['available', 'Disponible'], ['assigned', 'Affecté'], ['unavailable', 'Indisponible']] },
    { key: 'service_due', label: 'Prochain entretien prévu', type: 'date' }, { key: 'replacement', label: 'Véhicule de remplacement' },
  ],
  vehicle_maintenance: [
    { key: 'registration', label: 'Véhicule / immatriculation', required: true }, { key: 'date', label: 'Date prévue ou réalisée', type: 'date', required: true },
    { key: 'maintenance_type', label: 'Entretien / réparation', required: true }, { key: 'status', label: 'État', type: 'select', options: [['planned', 'Prévu'], ['completed', 'Réalisé'], ['cancelled', 'Annulé']] },
    { key: 'cost', label: 'Coût (FCFA)', type: 'number', step: '1' }, { key: 'downtime_days', label: 'Jours d’immobilisation', type: 'number', step: '1' }, { key: 'replacement', label: 'Véhicule de remplacement' },
  ],
  absence: [
    { key: 'category', label: 'Catégorie générale', type: 'select', required: true, options: [['sante', 'Santé (sans détail médical)'], ['conge', 'Congé'], ['indisponibilite', 'Indisponibilité'], ['other', 'Autre']] },
    { key: 'starts_on', label: 'Début', type: 'date', required: true }, { key: 'ends_on', label: 'Fin', type: 'date', required: true },
  ],
  compensation: [
    { key: 'category', label: 'Type', type: 'select', required: true, options: [['salary', 'Rémunération'], ['commission', 'Commission'], ['bonus', 'Prime'], ['rate_change', 'Changement de tarif']] },
    { key: 'amount', label: 'Montant versé / dû (FCFA)', type: 'number', required: true, step: '1' }, { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'previous_rate', label: 'Ancien tarif (si changement)' }, { key: 'new_rate', label: 'Nouveau tarif (si changement)' }, { key: 'note', label: 'Note', type: 'textarea' },
  ],
  corrective_action: [
    { key: 'problem', label: 'Problème constaté', type: 'textarea', required: true }, { key: 'action', label: 'Action prévue', type: 'textarea', required: true },
    { key: 'owner', label: 'Responsable', required: true }, { key: 'due_date', label: 'Date limite', type: 'date', required: true },
    { key: 'metric', label: 'Indicateur à vérifier', required: true }, { key: 'status', label: 'État', type: 'select', options: [['planned', 'Prévue'], ['in_progress', 'En cours'], ['done', 'Terminée']] }, { key: 'result', label: 'Résultat constaté', type: 'textarea' },
  ],
};

function recordDuration(record: AdminRecord) {
  if (record.record_type === 'absence' && record.data.starts_on && record.data.ends_on) {
    const start = new Date(`${record.data.starts_on}T00:00:00Z`).getTime();
    const end = new Date(`${record.data.ends_on}T00:00:00Z`).getTime();
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) return `${Math.floor((end - start) / 86400000) + 1} jour(s) d’absence`;
  }
  if (record.record_type === 'incident' && record.data.started_at && record.data.ended_at) {
    const start = new Date(String(record.data.started_at)).getTime();
    const end = new Date(String(record.data.ended_at)).getTime();
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      const minutes = Math.round((end - start) / 60000);
      return `Durée : ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
    }
  }
  return '';
}

export default function AdminOperationsPage() {
  const { appointments } = useApp();
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [type, setType] = useState<AdminRecordType>('incident');
  const [recordId, setRecordId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [data, setData] = useState<Record<string, string | number | boolean | null>>({});
  const [appointmentId, setAppointmentId] = useState('');
  const [subjectUserId, setSubjectUserId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [recordRows, userRows] = await Promise.all([
        apiRequest<AdminRecord[]>('/admin/records'), apiRequest<Array<Record<string, unknown>>>('/admin/users'),
      ]);
      setRecords(recordRows);
      setUsers(userRows.map(mapAdminUser));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de charger les registres.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const visibleRecords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return records.filter((record) => record.record_type === type && (!query || `${record.title} ${record.subject_user_name} ${JSON.stringify(record.data)}`.toLocaleLowerCase().includes(query)));
  }, [records, search, type]);

  const resetForm = () => { setRecordId(null); setTitle(''); setData({}); setAppointmentId(''); setSubjectUserId(''); };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (type === 'invoice_payment' && Number(data.paid_amount ?? 0) > 0 && !data.paid_date) {
        setError('Indiquez la date réelle d’encaissement pour le montant reçu.');
        setSaving(false);
        return;
      }
      const payload = { record_type: type, title: title.trim(), data, appointment_id: appointmentId || null, subject_user_id: subjectUserId || null };
      const result = await apiRequest<AdminRecord>(recordId ? `/admin/records/${recordId}` : '/admin/records', { method: recordId ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
      setRecords((current) => recordId ? current.map((row) => row.id === result.id ? result : row) : [result, ...current]);
      resetForm();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'L’enregistrement a échoué.'); }
    finally { setSaving(false); }
  };

  const edit = (record: AdminRecord) => {
    const editableData = { ...record.data };
    if (record.record_type === 'incident' && !editableData.started_at && record.occurred_at) {
      const occurred = new Date(record.occurred_at);
      editableData.started_at = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Africa/Porto-Novo', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      }).format(occurred).replace(' ', 'T');
    }
    setRecordId(record.id); setTitle(record.title); setData(editableData); setAppointmentId(record.appointment_id ?? ''); setSubjectUserId(record.subject_user_id ?? '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (record: AdminRecord) => {
    if (!window.confirm(`Supprimer « ${record.title} » ?`)) return;
    try { await apiRequest<void>(`/admin/records/${record.id}`, { method: 'DELETE' }); setRecords((current) => current.filter((row) => row.id !== record.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'La suppression a échoué.'); }
  };

  const selectedType = recordTypes.find((item) => item.id === type)!;
  const relatedUsers = type === 'churn' || type === 'complaint' ? users.filter((item) => item.role === 'customer' || item.role === 'enterprise') : users.filter((item) => item.role === 'provider');

  return <div className="admin-operations-page">
    <section className="panel admin-panel">
      <div className="admin-panel-title"><h2><ClipboardList size={19} /> Registres opérationnels</h2><button className="button secondary small" type="button" onClick={() => void reload()} disabled={loading}><RefreshCw size={15} /> Actualiser</button></div>
      <p className="admin-data-note">Chaque entrée est conservée avec son lien vers le livreur, le client ou la livraison lorsqu’il est renseigné. Aucune information n’est préremplie à partir d’une supposition.</p>
      <div className="admin-record-tabs">{recordTypes.map((item) => <button key={item.id} type="button" className={type === item.id ? 'active' : ''} onClick={() => { setType(item.id); resetForm(); }}>{item.label}</button>)}</div>
      <div className="admin-operations-grid">
        <form className="admin-record-form" onSubmit={(event) => void save(event)}>
          <h3>{recordId ? 'Modifier' : 'Ajouter'} · {selectedType.label}</h3>
          <label>Titre<input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={selectedType.label} /></label>
          <div className="admin-record-fields">{fieldsByType[type].map((field) => <label key={field.key}>{field.label}{field.type === 'select' ? <select required={field.required} value={String(data[field.key] ?? '')} onChange={(event) => setData((current) => ({ ...current, [field.key]: event.target.value }))}><option value="">Non renseigné</option>{field.options?.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select> : field.type === 'textarea' ? <textarea required={field.required} rows={2} value={String(data[field.key] ?? '')} onChange={(event) => setData((current) => ({ ...current, [field.key]: event.target.value }))} /> : <input required={field.required} type={field.type ?? 'text'} step={field.step} value={String(data[field.key] ?? '')} onChange={(event) => setData((current) => ({ ...current, [field.key]: field.type === 'number' ? event.target.value === '' ? '' : Number(event.target.value) : event.target.value }))} />}</label>)}</div>
          <label>Livraison liée{type === 'incident' || type === 'complaint' ? '' : ' (facultatif)'}<select required={type === 'incident' || type === 'complaint'} value={appointmentId} onChange={(event) => setAppointmentId(event.target.value)}><option value="">Aucune livraison liée</option>{appointments.map((item) => <option key={item.id} value={item.id}>#{item.id.slice(0, 8)} · {item.customer} · {item.date}</option>)}</select></label>
          <label>{type === 'churn' ? 'Client concerné' : type === 'complaint' ? 'Client lié (facultatif)' : 'Livreur lié (facultatif)'}<select required={type === 'churn'} value={subjectUserId} onChange={(event) => setSubjectUserId(event.target.value)}><option value="">Aucun compte lié</option>{relatedUsers.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.phone || item.email}</option>)}</select></label>
          {type === 'absence' && data.category === 'sante' && <p className="admin-data-note">Pour une absence santé, seules la catégorie générale et les dates sont demandées.</p>}
          <div className="admin-record-form-actions"><button className="button primary" type="submit" disabled={saving}>{saving ? 'Enregistrement…' : recordId ? 'Enregistrer les changements' : 'Enregistrer'}</button>{recordId && <button className="button secondary" type="button" onClick={resetForm}>Annuler</button>}</div>
        </form>
        <section className="admin-record-list">
          <div className="admin-record-list-heading"><h3>{selectedType.section} enregistrés</h3><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher dans les entrées…" aria-label="Rechercher dans les entrées" /></div>
          {loading ? <AdminOperationsEmpty text="Chargement des données…" /> : visibleRecords.length ? visibleRecords.map((record) => <article className="admin-record-card" key={record.id}>
            <div className="admin-record-card-heading"><div><strong>{record.title}</strong><small>{record.subject_user_name || 'Aucun livreur ou client lié'} · {record.record_type === 'incident' && record.occurred_at ? beninDateTime(record.occurred_at) : prettyDate(record.created_at.slice(0, 10))}</small></div><div><button type="button" aria-label="Modifier" onClick={() => edit(record)}><Pencil size={15} /></button><button type="button" aria-label="Supprimer" onClick={() => void remove(record)}><Trash2 size={15} /></button></div></div>
            {record.appointment_reference && <small>Livraison #{record.appointment_reference.slice(0, 8)}</small>}
            {recordDuration(record) && <small>{recordDuration(record)}</small>}
            <div className="admin-record-data">{Object.entries(record.data).filter(([, value]) => value !== '' && value != null).map(([key, value]) => <span key={key}><b>{key.replaceAll('_', ' ')} :</b> {typeof value === 'number' && /amount|cost|refund|billed|paid/.test(key) ? money(value) : String(value)}</span>)}</div>
          </article>) : <AdminOperationsEmpty text="Aucune entrée enregistrée pour cette rubrique." />}
        </section>
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="admin-record-disclaimer"><HeartPulse size={16} /> Les absences santé ne recueillent aucun diagnostic médical.</div>
    </section>
  </div>;
}

function AdminOperationsEmpty({ text }: { text: string }) { return <div className="admin-empty"><Truck size={22} /><span>{text}</span></div>; }
