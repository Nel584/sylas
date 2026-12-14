import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import DeliveryServicePicker from '../components/DeliveryServicePicker';

export default function CustomerCreatePage() {
  return <div className="dashboard-page customer-workspace-page">
    <div className="page-heading">
      <div><span className="eyebrow">Espace client</span><h1>Créer une livraison</h1><p>Choisissez un service, puis remplissez le formulaire de départ, d’arrivée, de colis et de véhicule souhaité.</p></div>
      <Link className="button secondary" to="/app/customer/deliveries">Mes livraisons <ArrowRight size={16} /></Link>
    </div>
    <DeliveryServicePicker />
  </div>;
}
