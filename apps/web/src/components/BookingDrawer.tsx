import { CalendarDays, Check, ChevronRight, Clock, MapPin, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { addDays, format } from 'date-fns';
import { useApp } from '../lib/useApp';
import { money, prettyDate } from '../lib/format';
import { mobileMoneyOperators, preferredOperatorKey } from '../lib/paymentOptions';
import { isCustomerRole } from '../lib/roles';
import type { MobileMoneyOperator } from '../lib/types';

export default function BookingDrawer() {
  const { selectedService, services, openBooking, closeBooking, bookService, user } = useApp();
  const minimumDate = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  const [date, setDate] = useState(minimumDate);
  const [time, setTime] = useState('10:30');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentOperator, setPaymentOperator] = useState<MobileMoneyOperator>('mtn');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (selectedService) {
      setStep(1);
      setError('');
      setDate(minimumDate);
      setAddress('');
      setNotes('');
      setPaymentPhone('');
      const preferredOperator = localStorage.getItem(preferredOperatorKey);
      if (mobileMoneyOperators.some((operator) => operator.id === preferredOperator)) {
        setPaymentOperator(preferredOperator as MobileMoneyOperator);
      }
    }
  }, [selectedService, minimumDate]);

  if (!selectedService || !user || !isCustomerRole(user.role)) return null;

  const normalizedPaymentPhone = paymentPhone.trim().replace(/[\s()-]/g, '');
  const validPaymentPhone = /^\+[1-9]\d{7,14}$/.test(normalizedPaymentPhone);
  const canContinue = step === 1
    ? Boolean(selectedService)
    : step === 2
      ? date >= minimumDate && address.trim().length >= 8
      : step === 3 && validPaymentPhone;

  const submit = async () => {
    setError('');
    setSubmitting(true);
    try {
      await bookService({
        service: selectedService,
        date,
        time,
        address,
        notes,
        paymentOperator,
        paymentPhone: normalizedPaymentPhone,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'La demande de livraison a échoué.');
    } finally {
      setSubmitting(false);
    }
  };

  const maskedPhone = paymentPhone.replace(/\d(?=(?:\D*\d){2}$)/g, '•');

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="Créer une livraison">
      <button className="drawer-backdrop-click" onClick={closeBooking} aria-label="Fermer" />
      <aside className="booking-drawer">
        <div className="drawer-header"><div><span className="eyebrow">Nouvelle livraison · Étape {step} sur 4</span><h2>{['Choisir un service', 'Informations de livraison', 'Moyen de paiement', 'Vérifier et confirmer'][step - 1]}</h2></div><button className="icon-button" onClick={closeBooking} aria-label="Fermer"><X /></button></div>
        <div className="booking-progress customer-booking-progress">{[1, 2, 3, 4].map((item) => <span key={item} className={step >= item ? 'active' : ''}>{item}</span>)}</div>
        <div className="drawer-content">
          <div className="booking-service-summary"><img src={selectedService.image} alt="" /><div><small>{selectedService.provider}</small><strong>{selectedService.title}</strong><span>{money(selectedService.price)} · {selectedService.duration}</span></div></div>
          {step === 1 && <div className="booking-form">
            <label><span>Service ou type de livraison</span><select value={selectedService.id} onChange={(event) => {
              const service = services.find((item) => item.id === event.target.value);
              if (service) openBooking(service);
            }}>{services.map((service) => <option key={service.id} value={service.id}>{service.title} · {service.provider} · {money(service.price)}</option>)}</select></label>
            <p className="client-payment-note">Le montant affiché est celui du service choisi. Il ne sera pas débité avant la confirmation d’un prestataire de paiement.</p>
            <button className="button primary full" disabled={!canContinue} onClick={() => setStep(2)}>Continuer <ChevronRight size={18} /></button>
          </div>}
          {step === 2 && <div className="booking-form">
            <label><span><CalendarDays size={17} /> Date souhaitée</span><input type="date" value={date} min={minimumDate} onChange={(event) => setDate(event.target.value)} /></label>
            <label><span><Clock size={17} /> Heure souhaitée</span><select value={time} onChange={(event) => setTime(event.target.value)}><option value="08:30">08:30</option><option value="10:30">10:30</option><option value="13:30">13:30</option><option value="16:00">16:00</option></select></label>
            <label><span><MapPin size={17} /> Adresse de livraison</span><textarea required value={address} onChange={(event) => setAddress(event.target.value)} rows={3} placeholder="Maison, rue, quartier et ville" /></label>
            <label><span>Instructions complémentaires (facultatif)</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} placeholder="Informations utiles au livreur" /></label>
            <div className="availability-note"><Check size={18} /><div><strong>La disponibilité est vérifiée à la confirmation.</strong><span>Si le créneau est déjà pris, vous pourrez choisir une autre heure.</span></div></div>
            <div className="client-booking-navigation"><button className="button text" onClick={() => setStep(1)}>Retour</button><button className="button primary" disabled={!canContinue} onClick={() => setStep(3)}>Continuer <ChevronRight size={18} /></button></div>
          </div>}
          {step === 3 && <div className="booking-form">
            <p className="client-payment-copy">Sélectionnez l’opérateur Mobile Money et saisissez le numéro associé au compte.</p>
            <div className="client-payment-operators" role="group" aria-label="Opérateur Mobile Money">
              {mobileMoneyOperators.map((operator) => <button key={operator.id} type="button" className={paymentOperator === operator.id ? 'active' : ''} aria-pressed={paymentOperator === operator.id} onClick={() => setPaymentOperator(operator.id)}>{operator.label}</button>)}
            </div>
            <label><span>Numéro du compte Mobile Money</span><input type="tel" inputMode="tel" autoComplete="tel" value={paymentPhone} onChange={(event) => setPaymentPhone(event.target.value)} placeholder="+229 01 23 45 67 89" /></label>
            <div className="client-payment-note"><ShieldCheck size={18} /><span>Ne saisissez jamais votre code PIN ni un code secret. Aucun prestataire de paiement n’est encore connecté : la transaction restera en attente.</span></div>
            <div className="client-booking-navigation"><button className="button text" onClick={() => setStep(2)}>Retour</button><button className="button primary" disabled={!canContinue} onClick={() => setStep(4)}>Vérifier <ChevronRight size={18} /></button></div>
          </div>}
          {step === 4 && <div className="review-booking">
            <div className="review-row"><span>Service</span><strong>{selectedService.title} · {selectedService.provider}</strong></div>
            <div className="review-row"><span>Date et heure</span><strong>{prettyDate(date)} · {time}</strong></div>
            <div className="review-row"><span>Adresse</span><strong>{address}</strong></div>
            <div className="review-row"><span>Opérateur</span><strong>{mobileMoneyOperators.find((operator) => operator.id === paymentOperator)?.label}</strong></div>
            <div className="review-row"><span>Numéro Mobile Money</span><strong>{maskedPhone}</strong></div>
            <div className="price-summary"><div className="total"><span>Montant de la livraison</span><strong>{money(selectedService.price)}</strong></div></div>
            <div className="client-payment-note"><ShieldCheck size={18} /><span>La demande de livraison sera créée avec un paiement « en attente ». Aucun paiement n’est considéré comme encaissé avant confirmation du prestataire.</span></div>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button className="button primary full" disabled={submitting} onClick={() => void submit()}>{submitting ? 'Envoi…' : 'Confirmer la demande'} <ChevronRight size={18} /></button>
            <button className="button text full" disabled={submitting} onClick={() => setStep(3)}>Modifier le paiement</button>
          </div>}
        </div>
      </aside>
    </div>
  );
}
