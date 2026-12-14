import { CalendarDays, Check, Clock3, Package, PackagePlus, RotateCw, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { addDays, format } from 'date-fns';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { useApp } from '../lib/useApp';
import { money, packageTypeLabel } from '../lib/format';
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

export default function DeliveryServicePicker() {
  const { services, loading, refreshData, showToast, user, bookService } = useApp();
  const activeServices = services.filter((service) => service.isActive);
  const minimumDate = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  const [serviceId, setServiceId] = useState('');
  const [date, setDate] = useState(minimumDate);
  const [time, setTime] = useState('10:30');
  const [pickupContactName, setPickupContactName] = useState(user?.name ?? '');
  const [pickupContactPhone, setPickupContactPhone] = useState(user?.phone ?? '');
  const [pickupCity, setPickupCity] = useState(user?.city ?? '');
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
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdAppointment, setCreatedAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    if (user) {
      setPickupContactName((current) => current || user.name);
      setPickupContactPhone((current) => current || user.phone || '');
      setPickupCity((current) => current || user.city);
    }
  }, [user]);

  useEffect(() => {
    if (activeServices.length && !activeServices.some((service) => service.id === serviceId)) {
      setServiceId(activeServices[0].id);
    }
  }, [activeServices, serviceId]);

  const selectedService = activeServices.find((service) => service.id === serviceId);
  const availableTransportModes = selectedService?.transportModes.length
    ? transportModes.filter((mode) => selectedService.transportModes.includes(mode.value))
    : transportModes;

  useEffect(() => {
    if (availableTransportModes.length && !availableTransportModes.some((mode) => mode.value === requestedTransportMode)) {
      setRequestedTransportMode(availableTransportModes[0].value);
    }
  }, [availableTransportModes, requestedTransportMode]);

  const refreshServices = async () => {
    setRefreshing(true);
    try {
      await refreshData();
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : 'Impossible d’actualiser les services.');
    } finally {
      setRefreshing(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!selectedService) {
      setError('Choisissez un service actif pour transmettre la demande.');
      return;
    }
    if (!/^\+?[0-9]{8,15}$/.test(normalizePhone(pickupContactPhone))) {
      setError('Saisissez un numéro de téléphone valide pour la personne qui remet le colis.');
      return;
    }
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
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La demande n’a pas pu être enregistrée. Réessayez.');
    } finally {
      setSubmitting(false);
    }
  };

  const deliveriesPath = user?.role === 'enterprise' ? '/app/enterprise/deliveries' : '/app/customer/deliveries';

  return <section className="panel delivery-request-panel">
    <form className="booking-form delivery-request-form" onSubmit={(event) => void submit(event)}>
      {createdAppointment && <div className="delivery-request-success-inline" role="status">
        <Check size={19} /><div><strong>Demande enregistrée</strong><span>Référence : {createdAppointment.id.slice(0, 8).toUpperCase()} · <StatusBadge status={createdAppointment.status} customerView /></span></div>
        <Link className="button secondary small" to={deliveriesPath}>Voir mes livraisons</Link>
      </div>}

      <label><span>Service et livreur</span><select required disabled={!activeServices.length} value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
        <option value="">{activeServices.length ? 'Choisir un service' : 'Aucun service actif'}</option>
        {activeServices.map((service) => <option key={service.id} value={service.id}>{service.title} · {service.provider} · {service.city}</option>)}
      </select></label>
      {selectedService && <p className="client-payment-note">Service choisi : {selectedService.title} avec {selectedService.provider}. Le tarif affiché ({money(selectedService.price)}) est indicatif et sera confirmé avant la prise en charge.</p>}

      <section className="delivery-request-section">
        <h2><UserRound size={18} /> Récupération du colis</h2>
        <div className="delivery-form-grid">
          <label><span>Nom de la personne qui remet le colis</span><input required minLength={2} maxLength={120} autoComplete="name" value={pickupContactName} onChange={(event) => setPickupContactName(event.target.value)} /></label>
          <label><span>Téléphone au départ</span><input required type="tel" inputMode="tel" minLength={8} maxLength={20} autoComplete="tel" value={pickupContactPhone} onChange={(event) => setPickupContactPhone(event.target.value)} placeholder="+229 01 23 45 67 89" /></label>
          <label><span>Ville de départ</span><input required minLength={2} maxLength={100} autoComplete="address-level2" value={pickupCity} onChange={(event) => setPickupCity(event.target.value)} /></label>
          <label><span>Quartier de départ</span><input required minLength={2} maxLength={120} value={pickupDistrict} onChange={(event) => setPickupDistrict(event.target.value)} /></label>
          <label className="delivery-form-full"><span>Rue, adresse ou repère de départ</span><textarea required minLength={3} maxLength={500} autoComplete="street-address" rows={2} value={pickupAddress} onChange={(event) => setPickupAddress(event.target.value)} placeholder="Rue, numéro de maison, repère visible…" /></label>
        </div>
      </section>

      <section className="delivery-request-section">
        <h2><Package size={18} /> Livraison et colis</h2>
        <div className="delivery-form-grid">
          <label><span>Nom de la personne qui reçoit le colis</span><input required minLength={2} maxLength={120} value={recipientName} onChange={(event) => setRecipientName(event.target.value)} /></label>
          <label><span>Téléphone à l’arrivée</span><input required type="tel" inputMode="tel" minLength={8} maxLength={20} value={recipientPhone} onChange={(event) => setRecipientPhone(event.target.value)} placeholder="+229 01 23 45 67 89" /></label>
          <label><span>Ville d’arrivée</span><input required minLength={2} maxLength={100} autoComplete="address-level2" value={destinationCity} onChange={(event) => setDestinationCity(event.target.value)} /></label>
          <label><span>Quartier d’arrivée</span><input required minLength={2} maxLength={120} value={destinationDistrict} onChange={(event) => setDestinationDistrict(event.target.value)} /></label>
          <label className="delivery-form-full"><span>Rue, adresse ou repère d’arrivée</span><textarea required minLength={3} maxLength={500} autoComplete="street-address" rows={2} value={destinationAddress} onChange={(event) => setDestinationAddress(event.target.value)} placeholder="Rue, numéro de maison, repère visible…" /></label>
          <label><span>Type ou taille du colis</span><select required value={packageType} onChange={(event) => setPackageType(event.target.value as PackageType)}>{packageTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label><span>Type de véhicule souhaité</span><select required value={requestedTransportMode} onChange={(event) => setRequestedTransportMode(event.target.value as CourierTransport)}>{availableTransportModes.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}</select></label>
          <label><span><CalendarDays size={16} /> Date souhaitée</span><input type="date" required min={minimumDate} value={date} onChange={(event) => setDate(event.target.value)} /></label>
          <label><span><Clock3 size={16} /> Heure souhaitée</span><select required value={time} onChange={(event) => setTime(event.target.value)}><option value="08:30">08:30</option><option value="10:30">10:30</option><option value="13:30">13:30</option><option value="16:00">16:00</option></select></label>
          <label className="delivery-form-full"><span>Instructions utiles au livreur <small>Facultatif</small></span><textarea maxLength={1000} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Consignes de remise, précautions ou repère supplémentaire…" /></label>
        </div>
      </section>

      {error && <div className="auth-error" role="alert">{error}</div>}
      {!activeServices.length && <div className="delivery-request-no-services"><PackagePlus size={20} /><span>Aucun service actif pour le moment. Vous pouvez remplir la demande; choisissez un service dès qu’un livreur en publie un.</span><button className="button secondary small" type="button" onClick={() => void refreshServices()} disabled={refreshing}><RotateCw size={15} />{refreshing ? 'Actualisation…' : 'Actualiser les services'}</button></div>}
      <div className="delivery-request-footer">
        <p className="client-payment-note">La demande sera envoyée après confirmation. Aucun paiement n’est encaissé à cette étape; le prix est confirmé avant la prise en charge.</p>
        <button className="button primary" type="submit" disabled={submitting || !activeServices.length || !serviceId}>{submitting ? 'Enregistrement…' : 'Créer la livraison'} <Check size={17} /></button>
      </div>
    </form>
  </section>;
}
