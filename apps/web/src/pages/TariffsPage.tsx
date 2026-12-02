import { ArrowRight, Bike, MapPin, Route, Search, ShieldCheck, SlidersHorizontal, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ServiceCard from '../components/ServiceCard';
import { useApp } from '../lib/useApp';

const deliveryRates = [
  { zone: 'Zone 1 — Proche', distance: '0 à 5 km', price: '1 000', icon: Bike },
  { zone: 'Zone 2 — Intermédiaire', distance: '5 à 10 km', price: '1 500', icon: MapPin },
  { zone: 'Zone 3 — Éloignée', distance: '10 à 20 km', price: '2 500', icon: Route },
  { zone: 'Hors zone', distance: 'Plus de 20 km', price: 'À confirmer', icon: ShieldCheck },
];

export default function TariffsPage() {
  const { categories, services, loading, refreshData } = useApp();
  const [category, setCategory] = useState('all');
  const [city, setCity] = useState('all');
  const [sort, setSort] = useState('recommended');
  const [minimumRating, setMinimumRating] = useState(false);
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
  const reset = () => {
    setCategory('all');
    setCity('all');
    setSort('recommended');
    setMinimumRating(false);
  };

  return (
    <section className="sylas-tariffs section" id="tarifs">
      <div className="container">
        <div className="sylas-tariffs-heading">
          <span className="eyebrow">Tarifs de livraison</span>
          <h1>Des prix clairs, selon votre distance.</h1>
          <p>Choisissez votre zone : le prix de votre course est confirmé avant le départ.</p>
        </div>
        <div className="sylas-tariff-grid">
          {deliveryRates.map(({ zone, distance, price, icon: Icon }) => (
            <article className="sylas-tariff-card" key={zone}>
              <span className="sylas-tariff-icon"><Icon size={25} /></span>
              <h2>{zone}</h2>
              <p className="sylas-tariff-distance">{distance}</p>
              <p className={price === 'À confirmer' ? 'sylas-tariff-price quote' : 'sylas-tariff-price'}>
                {price === 'À confirmer' ? price : <>{price} <small>FCFA</small></>}
              </p>
              <Link className="sylas-tariff-link" to="/contact">Commander <ArrowRight size={15} /></Link>
            </article>
          ))}
        </div>
        <p className="sylas-tariff-note"><ShieldCheck size={17} /> Tarifs indicatifs. Pour les courses hors zone, le prix est confirmé avec vous avant la livraison.</p>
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
