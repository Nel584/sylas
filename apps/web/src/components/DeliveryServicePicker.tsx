import { LoaderCircle, PackagePlus, RotateCw } from 'lucide-react';
import { useState } from 'react';
import ServiceCard from './ServiceCard';
import { useApp } from '../lib/useApp';

export default function DeliveryServicePicker() {
  const { services, loading, refreshData, showToast } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const activeServices = services.filter((service) => service.isActive);

  const refreshServices = async () => {
    setRefreshing(true);
    try {
      await refreshData();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Impossible d’actualiser les services.');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) return <section className="panel customer-empty-panel"><span className="service-refresh-spinner"><LoaderCircle size={24} /></span> Chargement des services disponibles…</section>;
  if (!activeServices.length) {
    return <section className="panel customer-empty-panel">
      <PackagePlus size={34} />
      <h2>Aucun service de livraison actif</h2>
      <p>La création d’une livraison sera disponible dès qu’un livreur aura publié un service. Actualisez la liste après sa publication.</p>
      <button className="button secondary" type="button" onClick={() => void refreshServices()} disabled={refreshing}>
        <span className={refreshing ? 'spin' : undefined}><RotateCw size={17} /></span>
        {refreshing ? 'Actualisation…' : 'Actualiser les services'}
      </button>
    </section>;
  }

  return <>
    <p className="client-payment-note">Le tarif affiché sur un service n’est pas un devis pour votre trajet. Le prix sera confirmé avant la prise en charge.</p>
    <div className="service-grid customer-create-service-grid">{activeServices.map((service) => <ServiceCard key={service.id} service={service} />)}</div>
  </>;
}
