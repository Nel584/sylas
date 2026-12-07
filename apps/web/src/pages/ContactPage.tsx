import { ArrowRight, Clock3, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { FormEvent } from 'react';
import { supportEmail } from '../lib/contactInfo';

export default function ContactPage() {
  const sendMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const whatsappMessage = [
      'Bonjour Sylas,',
      'Je vous contacte depuis le formulaire du site.',
      '',
      `Nom : ${formData.get('name')}`,
      `E-mail : ${formData.get('email')}`,
      `Objet : ${formData.get('subject')}`,
      '',
      'Message :',
      String(formData.get('message') ?? ''),
    ].join('\n');
    const whatsappUrl = `https://wa.me/2290145017053?text=${encodeURIComponent(whatsappMessage)}`;
    window.location.assign(whatsappUrl);
  };

  return (
    <div className="sylas-public-page">
      <section className="sylas-contact-hero">
        <div className="container sylas-contact-hero-inner">
          <div><span className="eyebrow">Contactez-nous</span><h1>Nous sommes toujours <span>à votre écoute.</span></h1><p>Une question, une demande ou un besoin d’assistance ? Notre équipe est là pour vous répondre.</p><a className="button primary" href={`mailto:${supportEmail}`}>Écrivez-nous <ArrowRight size={18} /></a></div>
          <img src="/images/sylas-contact-courier.png" alt="Un livreur Sylas à votre écoute" />
        </div>
      </section>
      <section className="container sylas-contact-content">
        <div className="sylas-contact-details">
          <span className="eyebrow">Nos coordonnées</span>
          <div><span className="sylas-contact-icon"><Phone /></span><p><strong>Téléphone</strong><a href="tel:+2290145017053">+229 01 45 01 70 53</a></p></div>
          <div><span className="sylas-contact-icon"><Mail /></span><p><strong>E-mail</strong><a href={`mailto:${supportEmail}`}>{supportEmail}</a></p></div>
          <div><span className="sylas-contact-icon"><MapPin /></span><p><strong>Adresse</strong><span>Cotonou, Bénin</span></p></div>
          <div><span className="sylas-contact-icon"><Clock3 /></span><p><strong>Horaires</strong><span>Lun – Sam : 7h à 20h</span></p></div>
        </div>
        <form className="sylas-contact-form" onSubmit={sendMessage}>
          <span className="eyebrow">Envoyez-nous un message</span>
          <div className="sylas-contact-form-row"><label>Nom complet *<input name="name" required minLength={2} maxLength={120} autoComplete="name" /></label><label>Adresse e-mail *<input name="email" type="email" required maxLength={254} autoComplete="email" /></label></div>
          <label>Objet *<input name="subject" required minLength={2} maxLength={150} /></label>
          <label>Votre message *<textarea name="message" rows={5} required minLength={10} maxLength={5000} /></label>
          <p className="sylas-contact-whatsapp-note">WhatsApp s’ouvrira avec votre message préparé. Appuyez sur « Envoyer » dans WhatsApp pour le transmettre.</p>
          <button className="button primary" type="submit"><MessageCircle size={18} /> Continuer sur WhatsApp <ArrowRight size={18} /></button>
        </form>
      </section>
    </div>
  );
}
