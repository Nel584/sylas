import { ArrowRight, LifeBuoy, MessageCircle, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supportEmail } from '../lib/contactInfo';

export default function CustomerHelpPage() {
  return <div className="dashboard-page customer-workspace-page">
    <div className="page-heading"><div><span className="eyebrow">Espace client</span><h1>Aide et assistance</h1><p>Retrouvez les réponses utiles au suivi d’une livraison et de son paiement.</p></div></div>
    <div className="customer-help-grid">
      <section className="panel customer-help-card"><LifeBuoy size={26} /><h2>Suivre une livraison</h2><p>Le statut de votre demande et les informations du livreur sont disponibles dans vos livraisons.</p><Link to="/app/customer/deliveries">Consulter mes livraisons <ArrowRight size={15} /></Link></section>
      <section className="panel customer-help-card"><ShieldCheck size={26} /><h2>Paiement Mobile Money</h2><p>Sans confirmation sécurisée du prestataire, la transaction reste « en attente ». Ne partagez jamais votre code PIN.</p><Link to="/app/customer/payments">Consulter mes paiements <ArrowRight size={15} /></Link></section>
      <section className="panel customer-help-card"><MessageCircle size={26} /><h2>Contacter l’assistance</h2><p>Notre équipe peut vous aider pour une réservation, une livraison ou une question sur votre compte.</p><a href={`mailto:${supportEmail}`}>Écrire à {supportEmail} <ArrowRight size={15} /></a></section>
    </div>
  </div>;
}
