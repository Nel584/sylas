import { ArrowRight, Bike, MapPin, Route, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

const deliveryRates = [
  { zone: 'Zone 1 — Proche', distance: '0 à 5 km', price: '1 000', icon: Bike },
  { zone: 'Zone 2 — Intermédiaire', distance: '5 à 10 km', price: '1 500', icon: MapPin },
  { zone: 'Zone 3 — Éloignée', distance: '10 à 20 km', price: '2 500', icon: Route },
  { zone: 'Hors zone', distance: 'Plus de 20 km', price: 'À confirmer', icon: ShieldCheck },
];

export default function TariffsPage() {
  return (
    <section className="sylas-tariffs section">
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
              <Link className="sylas-tariff-link" to="/services">Commander <ArrowRight size={15} /></Link>
            </article>
          ))}
        </div>
        <p className="sylas-tariff-note"><ShieldCheck size={17} /> Tarifs indicatifs. Pour les courses hors zone, le prix est confirmé avec vous avant la livraison.</p>
      </div>
    </section>
  );
}
