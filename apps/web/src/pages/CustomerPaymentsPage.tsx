import { ArrowRight, CreditCard, ExternalLink, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { money, prettyDate } from '../lib/format';
import { mobileMoneyOperatorLabels, mobileMoneyStatusLabels } from '../lib/paymentOptions';
import { useApp } from '../lib/useApp';

const transactionDate = (value: string) => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 'Date indisponible'
    : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
};

export default function CustomerPaymentsPage() {
  const { payments } = useApp();

  return <div className="dashboard-page customer-workspace-page">
    <div className="page-heading"><div><span className="eyebrow">Espace client</span><h1>Mes paiements</h1><p>Consultez les transactions liées à vos demandes de livraison.</p></div><Link className="button primary" to="/app/customer/create">Créer une livraison <ArrowRight size={16} /></Link></div>
    <div className="client-payment-note customer-payment-banner"><ShieldCheck size={19} /><span>Les paiements restent en attente tant qu’un prestataire Mobile Money n’a pas confirmé la transaction. Aucun paiement ne sera indiqué comme réussi avant cette confirmation.</span></div>
    {payments.length ? <div className="customer-payment-list">{payments.map((payment) => <article className="panel customer-payment-card" key={payment.id}>
      <div className="customer-payment-card-heading"><div><span className="eyebrow">Référence {payment.reference}</span><h2>{payment.deliveryTitle}</h2><small>{transactionDate(payment.createdAt)}</small></div><span className={`customer-payment-status ${payment.status}`}>{mobileMoneyStatusLabels[payment.status]}</span></div>
      <div className="customer-payment-details">
        <div><small>Livraison</small><strong>{payment.appointmentDate ? prettyDate(payment.appointmentDate) : 'Date non précisée'}</strong></div>
        <div><small>Montant</small><strong>{money(payment.amount)}</strong></div>
        <div><small>Opérateur</small><strong>{mobileMoneyOperatorLabels[payment.operator]}</strong></div>
        <div><small>Numéro masqué</small><strong>{payment.phoneMasked}</strong></div>
      </div>
      <div className="customer-payment-card-footer">
        <Link to="/app/customer/deliveries">Voir la livraison <ArrowRight size={15} /></Link>
        {payment.receiptUrl
          ? <a href={payment.receiptUrl} target="_blank" rel="noreferrer">Télécharger le reçu <ExternalLink size={14} /></a>
          : <span><CreditCard size={14} /> Reçu indisponible pendant l’attente de confirmation</span>}
      </div>
    </article>)}</div> : <section className="panel customer-empty-panel"><CreditCard size={34} /><h2>Aucun paiement enregistré</h2><p>Aucune transaction Mobile Money n’est actuellement enregistrée pour vos demandes. Le tarif d’une livraison sera confirmé avant sa prise en charge.</p><Link className="button primary" to="/app/customer/create">Créer une livraison</Link></section>}
  </div>;
}
