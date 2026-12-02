import { ArrowRight, Clock3, Mail, MapPin, Phone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api';

export default function ContactPage() {
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setSending(true);
    setFeedback(null);
    try {
      const result = await apiRequest<{ message: string }>('/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: formData.get('name'),
          email: formData.get('email'),
          subject: formData.get('subject'),
          message: formData.get('message'),
        }),
      });
      form.reset();
      setFeedback({ type: 'success', message: result.message });
    } catch (reason) {
      setFeedback({
        type: 'error',
        message: reason instanceof Error ? reason.message : 'Votre message n’a pas pu être envoyé. Réessayez.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="sylas-public-page">
      <section className="sylas-contact-hero">
        <div className="container sylas-contact-hero-inner">
          <div><span className="eyebrow">Contactez-nous</span><h1>Nous sommes toujours <span>à votre écoute.</span></h1><p>Une question, une demande ou un besoin d’assistance ? Notre équipe est là pour vous répondre.</p><a className="button primary" href="mailto:Sylas08@outlook.fr">Écrivez-nous <ArrowRight size={18} /></a></div>
          <img src="/images/sylas-contact-courier.png" alt="Un livreur Sylas à votre écoute" />
        </div>
      </section>
      <section className="container sylas-contact-content">
        <div className="sylas-contact-details">
          <span className="eyebrow">Nos coordonnées</span>
          <div><span className="sylas-contact-icon"><Phone /></span><p><strong>Téléphone</strong><a href="tel:+2290145017053">+229 01 45 01 70 53</a></p></div>
          <div><span className="sylas-contact-icon"><Mail /></span><p><strong>E-mail</strong><a href="mailto:Sylas08@outlook.fr">Sylas08@outlook.fr</a></p></div>
          <div><span className="sylas-contact-icon"><MapPin /></span><p><strong>Adresse</strong><span>Cotonou, Bénin</span></p></div>
          <div><span className="sylas-contact-icon"><Clock3 /></span><p><strong>Horaires</strong><span>Lun – Sam : 7h à 20h</span></p></div>
        </div>
        <form className="sylas-contact-form" onSubmit={(event) => void sendMessage(event)}>
          <span className="eyebrow">Envoyez-nous un message</span>
          <div className="sylas-contact-form-row"><label>Nom complet *<input name="name" required minLength={2} maxLength={120} autoComplete="name" /></label><label>Adresse e-mail *<input name="email" type="email" required maxLength={254} autoComplete="email" /></label></div>
          <label>Objet *<input name="subject" required minLength={2} maxLength={150} /></label>
          <label>Votre message *<textarea name="message" rows={5} required minLength={10} maxLength={5000} /></label>
          {feedback && <p className={`sylas-contact-feedback ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.message}</p>}
          <button className="button primary" type="submit" disabled={sending}>{sending ? 'Envoi en cours…' : 'Envoyer le message'} <ArrowRight size={18} /></button>
        </form>
      </section>
    </div>
  );
}
