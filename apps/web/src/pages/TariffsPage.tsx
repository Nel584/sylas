import {
  ArrowRight, MapPin, ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deliveryTariffOrigins, deliveryTariffsByCity } from '../lib/deliveryTariffs';
import { useApp } from '../lib/useApp';

const formatTariffPrice = (price: number | null) => price == null
  ? 'Tarif à confirmer'
  : `${price.toLocaleString('fr-FR')} FCFA`;

export default function TariffsPage() {
  const { user, showToast } = useApp();
  const navigate = useNavigate();
  const [tariffCity, setTariffCity] = useState<string>('all');
  const [destinationId, setDestinationId] = useState('agla');

  const tariffGroups = deliveryTariffOrigins
    .filter((origin) => tariffCity === 'all' || origin === tariffCity)
    .map((origin) => ({ city: origin, destinations: deliveryTariffsByCity[origin].neighborhoods }));
  const destinations = tariffGroups.flatMap((group) => group.destinations);
  const selectedDestination = destinations.find((item) => item.id === destinationId);
  const changeTariffCity = (nextCity: string) => {
    setTariffCity(nextCity);
    const nextDestinations = nextCity === 'all'
      ? deliveryTariffOrigins.flatMap((origin) => deliveryTariffsByCity[origin].neighborhoods)
      : deliveryTariffsByCity[nextCity]?.neighborhoods ?? [];
    if (!nextDestinations.some((item) => item.id === destinationId)) setDestinationId(nextDestinations[0]?.id ?? '');
  };
  const createDelivery = () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent('/app/customer/create')}`);
      return;
    }
    if (user.role === 'provider') {
      showToast('Seuls les particuliers et les entreprises peuvent créer une livraison.');
      return;
    }
    if (user.role === 'enterprise') {
      navigate('/app/enterprise/deliveries/new');
      return;
    }
    if (user.role === 'admin') {
      navigate('/app/admin/deliveries/new');
      return;
    }
    navigate('/app/customer/create');
  };

  return (
    <section className="sylas-tariffs section" id="tarifs">
      <div className="container">
        <div className="sylas-delivery-tariffs-hero">
          <div className="sylas-delivery-tariffs-hero-copy">
            <span className="sylas-delivery-tariffs-eyebrow"><MapPin size={14} /> Nos tarifs</span>
            <h1>Tarifs de livraison</h1>
            <p>Consultez nos tarifs selon votre ville de départ et votre destination</p>
          </div>
          <img src="/images/sylas-home-courier.png" alt="Livreur Sylas prêt à prendre en charge une livraison" />
        </div>

        <nav className="sylas-tariff-city-tabs" aria-label="Filtrer les tarifs par ville">
          {[
            { id: 'all', label: 'Tout' },
            { id: 'Abomey-Calavi', label: 'Abomey-Calavi' },
            { id: 'Cotonou', label: 'Cotonou' },
          ].map((item) => <button type="button" key={item.id} className={tariffCity === item.id ? 'active' : ''} aria-pressed={tariffCity === item.id} onClick={() => changeTariffCity(item.id)}>{item.label}</button>)}
        </nav>

        <div className="sylas-delivery-tariffs-layout sylas-tariff-reference-layout">
          <section className="sylas-tariff-selector panel" aria-label="Choisir un quartier">
            <div className="sylas-tariff-origin-label"><span>DÉPART DE</span><strong>{tariffCity === 'all' ? 'Toutes les zones' : tariffCity}</strong></div>
            {tariffGroups.map((group) => <div className="sylas-tariff-destinations" key={group.city}>
              <h2>{group.city}</h2>
              <div className="sylas-tariff-destination-buttons">
                {group.destinations.map((destination) => <button type="button" key={destination.id} className={destinationId === destination.id ? 'active' : ''} aria-pressed={destinationId === destination.id} onClick={() => setDestinationId(destination.id)}>{destination.name}</button>)}
              </div>
            </div>)}
          </section>

          <section className="sylas-tariff-table-panel panel" aria-live="polite">
            <div className="sylas-tariff-list-heading"><span>VERS</span><span>PRIX</span></div>
            <div className="sylas-tariff-price-list">
              {tariffGroups.flatMap((group) => group.destinations).map((destination) => <button type="button" key={destination.id} className={`sylas-tariff-price-row${destination.id === destinationId ? ' selected' : ''}`} onClick={() => setDestinationId(destination.id)} aria-current={destination.id === destinationId ? 'true' : undefined}>
                <span className="sylas-tariff-price-destination"><strong>{destination.name}</strong><small>{destination.locality}</small></span>
                <strong className={destination.prices.standard == null ? 'unconfirmed' : ''}>{formatTariffPrice(destination.prices.standard)}</strong>
              </button>)}
            </div>
            {!selectedDestination && <p className="sylas-tariff-selection-empty">Choisissez un quartier pour consulter son tarif.</p>}
          </section>
        </div>

        <div className="sylas-tariffs-reference-note"><ShieldCheck size={17} /><span>Les tarifs sans montant confirmé sont indiqués « Tarif à confirmer ».</span></div>
        <div className="sylas-tariffs-create-cta">
          <div><strong>Prêt à envoyer un colis ?</strong><span>Créez une demande de livraison depuis votre espace Sylas.</span></div>
          <button className="button primary" type="button" onClick={createDelivery}>Créer une livraison <ArrowRight size={17} /></button>
        </div>

      </div>
    </section>
  );
}
