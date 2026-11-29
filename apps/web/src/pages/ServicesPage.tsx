import { ArrowRight, BadgeCheck, Bike, MapPin, ShieldCheck, SlidersHorizontal, Search, Star, WalletCards, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ServiceCard from '../components/ServiceCard';
import { useApp } from '../lib/AppContext';

const deliveryServices = [
  { icon: Bike, title: 'Livraison rapide', description: 'Recevez vos colis en un temps record.' },
  { icon: ShieldCheck, title: 'Sécurité garantie', description: 'Vos biens sont entre de bonnes mains.' },
  { icon: MapPin, title: 'Suivi en temps réel', description: 'Suivez votre livraison à chaque étape.' },
  { icon: WalletCards, title: 'Paiement flexible', description: 'Payez selon vos préférences.' },
  { icon: BadgeCheck, title: 'Couverture nationale', description: 'Partout au Bénin, où que vous soyez.' },
];

export default function ServicesPage() {
  const [params, setParams] = useSearchParams();
  const { categories, services, loading, refreshData } = useApp();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [category, setCategory] = useState(params.get('category') ?? 'all');
  const [city, setCity] = useState(params.get('city') ?? 'all');
  const [sort, setSort] = useState('recommended');
  const [minimumRating, setMinimumRating] = useState(false);
  const cities = useMemo(() => Array.from(new Set([
    'Cotonou', 'Porto-Novo', 'Abomey-Calavi', 'Parakou',
    ...services.map((service) => service.city).filter(Boolean),
  ])), [services]);

  const filtered = useMemo(() => {
    let result = services.filter((service) => {
      const searchMatch = `${service.title} ${service.provider} ${service.description}`.toLowerCase().includes(query.toLowerCase());
      return service.isActive && searchMatch && (!minimumRating || service.rating >= 4.5) && (category === 'all' || service.category === category) && (city === 'all' || service.city === city);
    });
    if (sort === 'rating') result = [...result].sort((a, b) => b.rating - a.rating);
    if (sort === 'price-low') result = [...result].sort((a, b) => a.price - b.price);
    if (sort === 'price-high') result = [...result].sort((a, b) => b.price - a.price);
    return result;
  }, [query, category, city, sort, services, minimumRating]);

  const reset = () => { setQuery(''); setCategory('all'); setCity('all'); setSort('recommended'); setMinimumRating(false); setParams({}); };

  return (
    <section className="marketplace-page sylas-services-page">
      <div className="marketplace-hero sylas-services-hero"><div className="container"><span className="eyebrow">Nos services</span><h1>Des services pensés <span>pour vous.</span></h1><p>Avec SYLAS, profitez d’une livraison simple, rapide et sécurisée partout au Bénin.</p>
        <div className="sylas-service-offerings">{deliveryServices.map(({ icon: Icon, title, description }) => <article className="sylas-offering-card" key={title}><span><Icon size={34} /></span><h2>{title}</h2><p>{description}</p><a href="#services-disponibles">En savoir plus <ArrowRight size={15} /></a></article>)}</div>
        <div className="sylas-services-order"><div><h2>Commandez dès maintenant !</h2><p>Vos livraisons sont entre de bonnes mains.</p></div><a className="button light" href="#services-disponibles">Commander maintenant <ArrowRight size={17} /></a></div>
      </div></div>
      <div className="container marketplace-layout">
        <aside className="filter-panel"><div className="filter-title"><strong><SlidersHorizontal size={18} /> Filtrer les services</strong><button onClick={reset}>Réinitialiser</button></div><label>Catégorie<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">Toutes les catégories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Ville<select value={city} onChange={(event) => setCity(event.target.value)}><option value="all">Toutes les villes</option>{cities.map((item) => <option key={item}>{item}</option>)}</select></label><div className="filter-block"><span>Note minimale</span><button className={minimumRating ? "rating-filter active" : "rating-filter"} onClick={() => setMinimumRating((value) => !value)}><Star size={16} fill="currentColor" /> 4,5 et plus</button></div></aside>
        <div id="services-disponibles" className="marketplace-results"><div className="results-toolbar"><div><strong>{filtered.length} services</strong><span>Prestations disponibles</span></div><label>Trier par<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="recommended">Recommandés</option><option value="rating">Mieux notés</option><option value="price-low">Prix croissant</option><option value="price-high">Prix décroissant</option></select></label></div>
          {(query || category !== 'all' || city !== 'all' || minimumRating) && <div className="active-filters">{query && <button onClick={() => setQuery('')}>{query}<X size={14} /></button>}{category !== 'all' && <button onClick={() => setCategory('all')}>{categories.find((item) => item.id === category)?.name}<X size={14} /></button>}{city !== 'all' && <button onClick={() => setCity('all')}>{city}<X size={14} /></button>}{minimumRating && <button onClick={() => setMinimumRating(false)}>4.5+ rating<X size={14} /></button>}</div>}
          {loading && services.length === 0 ? <div className="empty-state"><p>Chargement des services…</p></div> : filtered.length ? <div className="service-grid marketplace-grid">{filtered.map((service) => <ServiceCard key={service.id} service={service} />)}</div> : <div className="empty-state"><Search size={36} /><h3>Aucun service trouvé</h3><p>Modifiez les filtres ou actualisez les services.</p><button className="button secondary" onClick={() => void refreshData()}>Actualiser les services</button></div>}
        </div>
      </div>
    </section>
  );
}
