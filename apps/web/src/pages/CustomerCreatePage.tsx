import { ArrowRight, PackagePlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import ServiceCard from '../components/ServiceCard';
import { useApp } from '../lib/useApp';

export default function CustomerCreatePage() {
  const { services, loading } = useApp();

  return <div className="dashboard-page customer-workspace-page">
    <div className="page-heading">
      <div><span className="eyebrow">Espace client</span><h1>Créer une livraison</h1><p>Choisissez un service pour démarrer votre demande.</p></div>
      <Link className="button secondary" to="/app/customer/deliveries">Mes livraisons <ArrowRight size={16} /></Link>
    </div>
    {services.length
      ? <div className="service-grid customer-create-service-grid">{services.map((service) => <ServiceCard key={service.id} service={service} />)}</div>
      : !loading && <section className="panel customer-empty-panel"><PackagePlus size={34} /><h2>Aucun service disponible</h2><p>Les services apparaîtront ici dès qu’un livreur en aura publié un.</p></section>}
  </div>;
}
