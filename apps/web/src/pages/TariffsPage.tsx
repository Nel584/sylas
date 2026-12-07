import {
  ArrowRight, Building2, CalendarDays, MapPin, Route, Search, ShieldCheck,
  SlidersHorizontal, Star, Truck, X, Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ServiceCard from '../components/ServiceCard';
import { deliveryTariffOrigins, deliveryTariffsByCity } from '../lib/deliveryTariffs';
import { useApp } from '../lib/useApp';

const formatTariffPrice = (price: number | null) => price == null
  ? 'Tarif à confirmer'
  : `${price.toLocaleString('fr-FR')} FCFA`;

export default function TariffsPage() {
  const { categories, services, loading, refreshData, user, showToast } = useApp();
  const navigate = useNavigate();
  const [category, setCategory] = useState('all');
  const [city, setCity] = useState('all');
  const [sort, setSort] = useState('recommended');
  const [minimumRating, setMinimumRating] = useState(false);
  const [departureCity, setDepartureCity] = useState<string>('Cotonou');
  const [destinationId, setDestinationId] = useState('cadjehoun');

  const cities = useMemo(() => Array.from(new Set([
    'Cotonou', 'Porto-Novo', 'Abomey-Calavi', 'Parakou',
    ...services.map((service) => service.city).filter(Boolean),
  ])), [services]);
  const filtered = useMemo(() => {
    let result = services.filter((service) =>
      service.isActive
      && (!minimumRating || service.rating >= 4.5)
      && (category === 'all' || service.category === category)
      && (city === 'all' || service.city === city),
    );
    if (sort === 'rating') result = [...result].sort((a, b) => b.rating - a.rating);
    if (sort === 'price-low') result = [...result].sort((a, b) => a.price - b.price);
    if (sort === 'price-high') result = [...result].sort((a, b) => b.price - a.price);
    return result;
  }, [category, city, minimumRating, services, sort]);

  const cityTariffs = deliveryTariffsByCity[departureCity];
  const destinations = [...cityTariffs.neighborhoods, ...cityTariffs.communes];
  const selectedDestination = destinations.find((destination) => destination.id === destinationId);
  const reset = () => {
    setCategory('all');
    setCity('all');
    setSort('recommended');
    setMinimumRating(false);
  };
  const changeDepartureCity = (nextCity: string) => {
    const nextCityTariffs = deliveryTariffsByCity[nextCity];
    setDepartureCity(nextCity);
    setDestinationId(
      nextCityTariffs?.neighborhoods.find((destination) => destination.id === 'cadjehoun')?.id
      ?? nextCityTariffs?.neighborhoods[0]?.id
      ?? nextCityTariffs?.communes[0]?.id
      ?? '',
    );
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

        <div className="sylas-delivery-tariffs-layout">
          <section className="sylas-tariff-selector panel">
            <label className="sylas-tariff-field">
              <span><MapPin size={17} /> Départ de</span>
              <select value={departureCity} onChange={(event) => changeDepartureCity(event.target.value)}>
                {deliveryTariffOrigins.map((origin) => <option key={origin} value={origin}>{origin}</option>)}
              </select>
            </label>

            <div className="sylas-tariff-destinations">
              <h2><Route size={17} /> Vers</h2>
              {cityTariffs.neighborhoods.length
                ? <div className="sylas-tariff-destination-buttons">
                  {cityTariffs.neighborhoods.map((destination) => (
                    <button
                      type="button"
                      key={destination.id}
                      className={destinationId === destination.id ? 'active' : ''}
                      aria-pressed={destinationId === destination.id}
                      onClick={() => setDestinationId(destination.id)}
                    >
                      {destination.name}
                    </button>
                  ))}
                </div>
                : <p className="sylas-tariff-selector-empty">Aucun quartier n’est configuré pour cette ville.</p>}
            </div>

            <label className="sylas-tariff-field">
              <span><Building2 size={17} /> Autres communes</span>
              <select
                value={cityTariffs.communes.some((destination) => destination.id === destinationId) ? destinationId : ''}
                onChange={(event) => setDestinationId(event.target.value)}
                disabled={!cityTariffs.communes.length}
              >
                <option value="">Sélectionner une commune</option>
                {cityTariffs.communes.map((destination) => (
                  <option key={destination.id} value={destination.id}>{destination.name}</option>
                ))}
              </select>
            </label>
          </section>

          <section className="sylas-tariff-table-panel panel" aria-live="polite">
            <div className="sylas-tariff-table-title">
              <h2><Route size={18} /> Destinations depuis {departureCity}</h2>
              {selectedDestination && <p>Destination choisie : <strong>{selectedDestination.name}</strong></p>}
            </div>
            {!selectedDestination && destinations.length > 0 && <p className="sylas-tariff-selection-empty">Sélectionnez un quartier ou une commune pour mettre en évidence sa ligne de tarif.</p>}
            {destinations.length ? <div className="sylas-tariff-table-scroll">
              <table className="sylas-tariff-table">
                <thead>
                  <tr>
                    <th scope="col">Destination</th>
                    <th scope="col"><span><Truck size={16} /> Standard<small>(30 à 60 min)</small></span></th>
                    <th scope="col"><span><Zap size={16} /> Express<small>(15 à 30 min)</small></span></th>
                    <th scope="col"><span><CalendarDays size={16} /> Programmé</span></th>
                  </tr>
                </thead>
                <tbody>
                  {destinations.map((destination) => (
                    <tr key={destination.id} className={destination.id === destinationId ? 'selected' : ''} aria-current={destination.id === destinationId ? 'true' : undefined}>
                      <td data-label="Destination"><span className="sylas-tariff-destination-name"><MapPin size={15} /><span><strong>{destination.name}</strong><small>{destination.locality}</small></span></span></td>
                      <td className={destination.prices.standard == null ? 'unconfirmed' : ''} data-label="Standard (30 à 60 min)">{formatTariffPrice(destination.prices.standard)}</td>
                      <td className={destination.prices.express == null ? 'unconfirmed' : ''} data-label="Express (15 à 30 min)">{formatTariffPrice(destination.prices.express)}</td>
                      <td className={destination.prices.scheduled == null ? 'unconfirmed' : ''} data-label="Programmé">{formatTariffPrice(destination.prices.scheduled)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div> : <div className="sylas-tariff-empty">
              <MapPin size={25} />
              <strong>Aucun tarif configuré pour {departureCity}</strong>
              <p>Les tarifs de cette ville seront affichés dès qu’ils auront été définis.</p>
            </div>}
          </section>
        </div>

        <div className="sylas-tariffs-reference-note"><ShieldCheck size={17} /><span>Les montants affichés pour Cotonou proviennent de la maquette et restent à valider avant publication. Les destinations sans montant configuré sont indiquées « Tarif à confirmer ».</span></div>
        <div className="sylas-tariffs-create-cta">
          <div><strong>Prêt à envoyer un colis ?</strong><span>Créez une demande de livraison depuis votre espace Sylas.</span></div>
          <button className="button primary" type="button" onClick={createDelivery}>Créer une livraison <ArrowRight size={17} /></button>
        </div>

        <div className="marketplace-layout" id="tarifs-services">
          <aside className="filter-panel">
            <div className="filter-title">
              <strong><SlidersHorizontal size={18} /> Filtrer les services</strong>
              <button onClick={reset}>Réinitialiser</button>
            </div>
            <label>Catégorie
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="all">Toutes les catégories</option>
                {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label>Ville
              <select value={city} onChange={(event) => setCity(event.target.value)}>
                <option value="all">Toutes les villes</option>
                {cities.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <div className="filter-block">
              <span>Note minimale</span>
              <button className={minimumRating ? 'rating-filter active' : 'rating-filter'} onClick={() => setMinimumRating((value) => !value)}>
                <Star size={16} fill="currentColor" /> 4,5 et plus
              </button>
            </div>
          </aside>
          <div className="marketplace-results">
            <div className="results-toolbar">
              <div><strong>{filtered.length} services</strong><span>Prestations disponibles</span></div>
              <label>Trier par
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option value="recommended">Recommandés</option>
                  <option value="rating">Mieux notés</option>
                  <option value="price-low">Prix croissant</option>
                  <option value="price-high">Prix décroissant</option>
                </select>
              </label>
            </div>
            {minimumRating && <div className="active-filters"><button onClick={() => setMinimumRating(false)}>4,5 et plus <X size={14} /></button></div>}
            {loading && services.length === 0
              ? <div className="empty-state"><p>Chargement des services…</p></div>
              : filtered.length
                ? <div className="service-grid marketplace-grid">{filtered.map((service) => <ServiceCard key={service.id} service={service} />)}</div>
                : <div className="empty-state"><Search size={36} /><h3>Aucun service trouvé</h3><p>Modifiez les filtres ou actualisez les services.</p><button className="button secondary" onClick={() => void refreshData()}>Actualiser les services</button></div>}
          </div>
        </div>
      </div>
    </section>
  );
}
