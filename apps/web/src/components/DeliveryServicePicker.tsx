import { PackagePlus } from 'lucide-react';
import ServiceCard from './ServiceCard';
import { useApp } from '../lib/useApp';

export default function DeliveryServicePicker() {
  const { services, loading } = useApp();
  const activeServices = services.filter((service) => service.isActive);

  if (loading) return <section className="panel customer-empty-panel">Chargement des services disponibles…</section>;
  if (!activeServices.length) {
    return <section className="panel customer-empty-panel">
      <PackagePlus size={34} />
      <h2>Aucun service disponible</h2>
      <p>Les services de livraison apparaîtront ici dès qu’un livreur en aura publié un.</p>
    </section>;
  }

  return <>
    <p className="client-payment-note">Le tarif affiché sur un service n’est pas un devis pour votre trajet. Le prix sera confirmé avant la prise en charge.</p>
    <div className="service-grid customer-create-service-grid">{activeServices.map((service) => <ServiceCard key={service.id} service={service} />)}</div>
  </>;
}
