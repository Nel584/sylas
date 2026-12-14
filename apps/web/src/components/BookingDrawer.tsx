import { CalendarDays, Check, ChevronRight, Clock, Package, ShieldCheck, UserRound, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { addDays, format } from 'date-fns';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { useApp } from '../lib/useApp';
import { money, prettyDate } from '../lib/format';
import { isCustomerRole } from '../lib/roles';
import type { Appointment, CourierTransport, PackageType } from '../lib/types';

const packageTypes: Array<{ value: PackageType; label: string }> = [
  { value: 'document', label: 'Document' },
  { value: 'small', label: 'Petit colis' },
  { value: 'medium', label: 'Colis moyen' },
  { value: 'large', label: 'Colis volumineux' },
];
const transportModes: Array<{ value: CourierTransport; label: string }> = [
  { value: 'motorcycle', label: 'Moto' },
  { value: 'bicycle', label: 'Vélo' },
  { value: 'car', label: 'Voiture' },
];

const normalizePhone = (value: string) => value.trim().replace(/[\s()-]/g, '');
const fullAddress = (city: string, district: string, address: string) => [address, district, city].filter(Boolean).join(', ');

export default function BookingDrawer() {
  const { selectedService, services, openBooking, closeBooking, bookService, user } = useApp();
  const minimumDate = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  const [date, setDate] = useState(minimumDate);
  const [time, setTime] = useState('10:30');
  const [pickupContactName, setPickupContactName] = useState('');
  const [pickupContactPhone, setPickupContactPhone] = useState('');
  const [pickupCity, setPickupCity] = useState('');
  const [pickupDistrict, setPickupDistrict] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [destinationDistrict, setDestinationDistrict] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [packageType, setPackageType] = useState<PackageType>('small');
  const [requestedTransportMode, setRequestedTransportMode] = useState<CourierTransport>('motorcycle');
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdAppointment, setCreatedAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    if (!selectedService) return;
    setStep(1);
    setError('');
    setCreatedAppointment(null);
    setDate(minimumDate);
    setTime('10:30');
    setPickupContactName(user?.name ?? '');
    setPickupContactPhone(user?.phone ?? '');
    setPickupCity(user?.city ?? '');
    setPickupDistrict('');
    setPickupAddress('');
    setRecipientName('');
    setRecipientPhone('');
    setDestinationCity('');
    setDestinationDistrict('');
    setDestinationAddress('');
    setPackageType('small');
    setRequestedTransportMode(selectedService.transportModes[0] ?? 'motorcycle');
    setNotes('');
  }, [selectedService, minimumDate, user?.city, user?.name, user?.phone]);

  if (!selectedService || !user || !isCustomerRole(user.role)) return null;

  const continueFromPickup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!/^\+?[0-9]{8,15}$/.test(normalizePhone(pickupContactPhone))) {
      setError('Saisissez un numéro de téléphone valide pour la personne qui remet le colis.');
      return;
    }
    setStep(3);
  };

  const continueToReview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!/^\+?[0-9]{8,15}$/.test(normalizePhone(recipientPhone))) {
      setError('Saisissez un numéro de téléphone valide pour la personne qui reçoit le colis.');
      return;
    }
    const pickup = fullAddress(pickupCity, pickupDistrict, pickupAddress).toLocaleLowerCase();
    const destination = fullAddress(destinationCity, destinationDistrict, destinationAddress).toLocaleLowerCase();
    if (pickup === destination) {
      setError('L’adresse d’arrivée doit être différente de l’adresse de départ.');
      return;
    }
    setStep(4);
  };

  const submit = async () => {
    setError('');
    setSubmitting(true);
    try {
      const appointment = await bookService({
        service: selectedService,
        date,
        time,
        pickupContactName: pickupContactName.trim(),
        pickupContactPhone: normalizePhone(pickupContactPhone),
        pickupCity: pickupCity.trim(),
        pickupDistrict: pickupDistrict.trim(),
        pickupAddress: pickupAddress.trim(),
        recipientName: recipientName.trim(),
        recipientPhone: normalizePhone(recipientPhone),
        destinationCity: destinationCity.trim(),
        destinationDistrict: destinationDistrict.trim(),
        destinationAddress: destinationAddress.trim(),
        packageType,
        requestedTransportMode,
        notes: notes.trim(),
      });
      setCreatedAppointment(appointment);
      setStep(5);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La demande n’a pas pu être enregistrée. Réessayez.');
    } finally {
      setSubmitting(false);
    }
  };

  const availableTransportModes = selectedService.transportModes.length ? transportModes.filter((mode) => selectedService.transportModes.includes(mode.value)) : transportModes;
  const pickupLocation = fullAddress(pickupCity, pickupDistrict, pickupAddress);
  const destinationLocation = fullAddress(destinationCity, destinationDistrict, destinationAddress);
  const deliveriesPath = user.role === 'enterprise' ? '/app/enterprise/deliveries' : '/app/customer/deliveries';

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="Créer une livraison">
      <button className="drawer-backdrop-click" onClick={closeBooking} aria-label="Fermer" />
      <aside className="booking-drawer">
        <div className="drawer-header">
          <div>
            <span className="eyebrow">{step < 5 ? `Nouvelle livraison · Étape ${step} sur 4` : 'Demande enregistrée'}</span>
            <h2>{['Choisir un service', 'Départ et expéditeur', 'Arrivée, colis et véhicule', 'Vérifier et confirmer', 'Confirmation'][step - 1]}</h2>
          </div>
          <button className="icon-button" onClick={closeBooking} aria-label="Fermer"><X /></button>
        </div>
        {step < 5 && <div className="booking-progress customer-booking-progress">{[1, 2, 3, 4].map((item) => <span key={item} className={step >= item ? 'active' : ''}>{item}</span>)}</div>}
        <div className="drawer-content">
          {step < 5 && <div className="booking-service-summary"><img src={selectedService.image} alt="" /><div><small>{selectedService.provider}</small><strong>{selectedService.title}</strong><span>Tarif affiché : {money(selectedService.price)} · à confirmer selon le trajet</span></div></div>}

          {step === 1 && <div className="booking-form">
            <label><span>Service ou type de livraison</span><select value={selectedService.id} onChange={(event) => {
              const service = services.find((item) => item.id === event.target.value);
              if (service) openBooking(service);
            }}>{services.filter((service) => service.isActive).map((service) => <option key={service.id} value={service.id}>{service.title} · {service.provider}</option>)}</select></label>
            <p className="client-payment-note">Le tarif affiché n’est pas un devis pour votre trajet. L’entreprise ou le livreur confirmera le prix avant la prise en charge.</p>
            <button className="button primary full" onClick={() => setStep(2)}>Continuer <ChevronRight size={18} /></button>
          </div>}

          {step === 2 && <form className="booking-form" onSubmit={continueFromPickup}>
            <p>Indiquez qui remet le colis et où le livreur doit le récupérer.</p>
            <div className="delivery-form-grid">
              <label><span><UserRound size={16} /> Nom de la personne qui remet le colis</span><input required minLength={2} maxLength={120} autoComplete="name" value={pickupContactName} onChange={(event) => setPickupContactName(event.target.value)} /></label>
              <label><span>Téléphone de contact au départ</span><input required type="tel" inputMode="tel" minLength={8} maxLength={20} autoComplete="tel" value={pickupContactPhone} onChange={(event) => setPickupContactPhone(event.target.value)} placeholder="+229 01 23 45 67 89" /></label>
              <label><span>Ville de départ</span><input required minLength={2} maxLength={100} autoComplete="address-level2" value={pickupCity} onChange={(event) => setPickupCity(event.target.value)} /></label>
              <label><span>Quartier de départ</span><input required minLength={2} maxLength={120} value={pickupDistrict} onChange={(event) => setPickupDistrict(event.target.value)} /></label>
              <label className="delivery-form-full"><span>Rue, adresse ou repère de départ</span><textarea required minLength={3} maxLength={500} autoComplete="street-address" rows={2} value={pickupAddress} onChange={(event) => setPickupAddress(event.target.value)} placeholder="Rue, numéro de maison, repère visible…" /></label>
            </div>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <div className="client-booking-navigation"><button className="button text" type="button" onClick={() => setStep(1)}>Retour</button><button className="button primary" type="submit">Continuer <ChevronRight size={18} /></button></div>
          </form>}

          {step === 3 && <form className="booking-form" onSubmit={continueToReview}>
            <p>Renseignez le destinataire, l’adresse d’arrivée, le colis et le véhicule adapté à votre livraison.</p>
            <div className="delivery-form-grid">
              <label><span><UserRound size={16} /> Nom de la personne qui reçoit le colis</span><input required minLength={2} maxLength={120} autoComplete="name" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} /></label>
              <label><span>Téléphone de contact à l’arrivée</span><input required type="tel" inputMode="tel" minLength={8} maxLength={20} autoComplete="tel" value={recipientPhone} onChange={(event) => setRecipientPhone(event.target.value)} placeholder="+229 01 23 45 67 89" /></label>
              <label><span>Ville d’arrivée</span><input required minLength={2} maxLength={100} autoComplete="address-level2" value={destinationCity} onChange={(event) => setDestinationCity(event.target.value)} /></label>
              <label><span>Quartier d’arrivée</span><input required minLength={2} maxLength={120} value={destinationDistrict} onChange={(event) => setDestinationDistrict(event.target.value)} /></label>
              <label className="delivery-form-full"><span>Rue, adresse ou repère d’arrivée</span><textarea required minLength={3} maxLength={500} autoComplete="street-address" rows={2} value={destinationAddress} onChange={(event) => setDestinationAddress(event.target.value)} placeholder="Rue, numéro de maison, repère visible…" /></label>
              <label><span><Package size={16} /> Type ou taille du colis</span><select value={packageType} onChange={(event) => setPackageType(event.target.value as PackageType)}>{packageTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label><span><Package size={16} /> Type de véhicule souhaité</span><select required value={requestedTransportMode} onChange={(event) => setRequestedTransportMode(event.target.value as CourierTransport)}>{availableTransportModes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label><span><CalendarDays size={16} /> Date souhaitée</span><input type="date" required min={minimumDate} value={date} onChange={(event) => setDate(event.target.value)} /></label>
              <label><span><Clock size={16} /> Heure souhaitée</span><select value={time} onChange={(event) => setTime(event.target.value)}><option value="08:30">08:30</option><option value="10:30">10:30</option><option value="13:30">13:30</option><option value="16:00">16:00</option></select></label>
              <label className="delivery-form-full"><span>Instructions utiles au livreur <small>Facultatif</small></span><textarea maxLength={1000} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Consignes de remise, précautions ou autre repère…" /></label>
            </div>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <div className="client-booking-navigation"><button className="button text" type="button" onClick={() => setStep(2)}>Retour</button><button className="button primary" type="submit">Vérifier la demande <ChevronRight size={18} /></button></div>
          </form>}

          {step === 4 && <div className="review-booking">
            <div className="review-row"><span>Service</span><strong>{selectedService.title} · {selectedService.provider}</strong></div>
            <div className="review-row"><span>Personne qui remet</span><strong>{pickupContactName} · {pickupContactPhone}</strong></div>
            <div className="review-row"><span>Adresse de départ</span><strong>{pickupLocation}</strong></div>
            <div className="review-row"><span>Personne qui reçoit</span><strong>{recipientName} · {recipientPhone}</strong></div>
            <div className="review-row"><span>Adresse d’arrivée</span><strong>{destinationLocation}</strong></div>
            <div className="review-row"><span>Colis</span><strong>{packageTypes.find((item) => item.value === packageType)?.label}</strong></div>
            <div className="review-row"><span>Véhicule souhaité</span><strong>{transportModes.find((item) => item.value === requestedTransportMode)?.label}</strong></div>
            <div className="review-row"><span>Date et heure</span><strong>{prettyDate(date)} · {time}</strong></div>
            {notes && <div className="review-row"><span>Instructions</span><strong>{notes}</strong></div>}
            <div className="delivery-price-confirmation"><strong>Prix à confirmer</strong><span>L’entreprise ou le livreur confirmera le tarif du trajet avant la prise en charge.</span></div>
            <div className="client-payment-note"><ShieldCheck size={18} /><span>Aucun paiement n’est encaissé lors de cette demande. Le suivi GPS en temps réel n’est pas connecté.</span></div>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <div className="client-booking-navigation"><button className="button text" disabled={submitting} onClick={() => setStep(3)}>Modifier</button><button className="button primary" disabled={submitting} onClick={() => void submit()}>{submitting ? 'Enregistrement…' : 'Confirmer la demande'} <Check size={18} /></button></div>
          </div>}

          {step === 5 && createdAppointment && <div className="delivery-request-success">
            <span className="delivery-request-success-icon"><Check size={24} /></span>
            <h3>Votre demande est enregistrée</h3>
            <p>La demande a été associée à votre compte et transmise au livreur sélectionné.</p>
            <div><small>Référence de la demande</small><strong>{createdAppointment.id.toUpperCase()}</strong></div>
            <div><small>Statut initial</small><StatusBadge status={createdAppointment.status} customerView /></div>
            <div><small>Prix</small><strong>À confirmer avant la prise en charge</strong></div>
            <p className="delivery-request-success-note">Aucun paiement n’a été encaissé. Les mises à jour de statut seront visibles dans « Mes livraisons »; aucun suivi GPS en temps réel n’est disponible.</p>
            <Link className="button primary full" to={deliveriesPath} onClick={closeBooking}>Voir mes livraisons</Link>
            <button className="button text full" onClick={closeBooking}>Fermer</button>
          </div>}
        </div>
      </aside>
    </div>
  );
}
