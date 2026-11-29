import { ArrowRight, Clock3, Mail, MapPin, Phone } from 'lucide-react';
import { type FormEvent } from 'react';

export default function ContactPage() {
  const sendMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const subject = encodeURIComponent(String(formData.get('subject')));
    const body = encodeURIComponent(
      `Nom : ${formData.get('name')}\nE-mail : ${formData.get('email')}\n\n${formData.get('message')}`,
    );
    window.location.href = `mailto:contact@sylas.bj?subject=${subject}&body=${body}`;
  };

  return (
    <div className="sylas-public-page">
      <section className="sylas-contact-hero">
        <div className="container sylas-contact-hero-inner">
          <div><span className="eyebrow">Contactez-nous</span><h1>Nous sommes toujours <span>à votre écoute.</span></h1><p>Une question, une demande ou un besoin d’assistance ? Notre équipe est là pour vous répondre.</p><a className="button primary" href="mailto:contact@sylas.bj">Écrivez-nous <ArrowRight size={18} /></a></div>
          <img src="/images/sylas-contact-courier.png" alt="Un livreur SYLAS à votre écoute" />
        </div>
      </section>
      <section className="container sylas-contact-content">
        <div className="sylas-contact-details">
          <span className="eyebrow">Nos coordonnées</span>
          <div><span className="sylas-contact-icon"><Phone /></span><p><strong>Téléphone</strong><a href="tel:+2290167891010">+229 01 67 89 10 10</a></p></div>
          <div><span className="sylas-contact-icon"><Mail /></span><p><strong>E-mail</strong><a href="mailto:contact@sylas.bj">contact@sylas.bj</a></p></div>
          <div><span className="sylas-contact-icon"><MapPin /></span><p><strong>Adresse</strong><span>Cotonou, Bénin</span></p></div>
          <div><span className="sylas-contact-icon"><Clock3 /></span><p><strong>Horaires</strong><span>Lun – Sam : 7h à 20h</span></p></div>
        </div>
        <form className="sylas-contact-form" onSubmit={sendMessage}>
          <span className="eyebrow">Envoyez-nous un message</span>
          <div className="sylas-contact-form-row"><label>Nom complet *<input name="name" required autoComplete="name" /></label><label>Adresse e-mail *<input name="email" type="email" required autoComplete="email" /></label></div>
          <label>Objet *<input name="subject" required /></label>
          <label>Votre message *<textarea name="message" rows={5} required /></label>
          <button className="button primary" type="submit">Envoyer le message <ArrowRight size={18} /></button>
        </form>
      </section>
    </div>
  );
}
