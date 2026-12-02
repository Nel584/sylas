import { ArrowRight, Bike, Clock3, Crosshair, Headphones, Home, MapPin, PackageCheck, ShieldCheck, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandName from '../components/BrandName';
import { useApp } from '../lib/useApp';
import { dashboardPathFor, isCustomerRole } from '../lib/roles';

export default function HomePage() {
  const { user, appointments } = useApp();
  const activeDelivery = appointments.find((item) => ['pending', 'confirmed', 'in_progress', 'completion_requested'].includes(item.status));
  const recentAddresses = Array.from(new Set(appointments.map((item) => item.address.trim()).filter(Boolean))).slice(0, 2);

  return (
    <>
      <section className="sylas-mobile-home">
        <div className="sylas-mobile-greeting">
          <div><h1>Bonjour{user ? `, ${user.name.split(' ')[0]}` : ''} !</h1><p>Livrer plus vite, plus proche de vous !</p></div>
          <Link className="sylas-mobile-notifications" to={user ? dashboardPathFor(user.role) : '/login'} aria-label="Mon espace"><UserRound size={20} /></Link>
        </div>
        <div className="sylas-mobile-location-card">
          <h2><MapPin size={20} fill="currentColor" /> Où souhaitez-vous livrer ?</h2>
          <div className="sylas-mobile-location-actions"><span><Crosshair size={19} /> {user?.city || 'Cotonou, Bénin'}</span><Link className="button primary" to="/tarifs#tarifs-services"><ArrowRight size={18} /> Nouvelle livraison</Link></div>
        </div>
        <div className="sylas-mobile-map" role="img" aria-label="Illustration de la zone de livraison">
          <span className="map-route" /><MapPin className="map-pin pin-one" fill="currentColor" /><Bike className="map-pin pin-two" /><MapPin className="map-pin pin-three" fill="currentColor" /><span className="map-location-dot" />
        </div>
        <section className="sylas-mobile-recent">
          <div className="sylas-mobile-section-title"><h2><Clock3 size={20} /> Adresses récentes</h2><Link to="/tarifs#tarifs-services">Voir tout <ArrowRight size={15} /></Link></div>
          {recentAddresses.length ? <div className="sylas-mobile-addresses">{recentAddresses.map((address, index) => <div className="sylas-mobile-address" key={address}><span>{index === 0 ? <Home size={21} /> : <MapPin size={21} />}</span><div><strong>Adresse récente</strong><small>{address}</small></div></div>)}</div> : <div className="sylas-mobile-empty-address"><MapPin size={19} /><span>Vos adresses utilisées apparaîtront ici.</span></div>}
        </section>
        <section className="sylas-mobile-current-delivery">
          <div className="sylas-mobile-section-title"><h2><Bike size={21} /> Ma livraison</h2><Link to={user && isCustomerRole(user.role) ? '/app/appointments' : user ? dashboardPathFor(user.role) : '/login'}>Voir tout <ArrowRight size={15} /></Link></div>
          {activeDelivery ? <Link className="sylas-mobile-delivery-summary" to={user && isCustomerRole(user.role) ? '/app/appointments' : user ? dashboardPathFor(user.role) : '/login'}><strong>{activeDelivery.serviceTitle}</strong><span>{activeDelivery.address}</span><small>{activeDelivery.date} · {activeDelivery.time}</small></Link> : <p className="sylas-mobile-no-delivery"><PackageCheck size={21} /> Aucune livraison en cours</p>}
        </section>
        <Link className="sylas-mobile-send-card" to="/tarifs#tarifs-services"><span><PackageCheck size={36} /></span><span><strong>Besoin d’envoyer un colis ?</strong><small>Lancez votre demande en quelques étapes.</small></span><i><ArrowRight size={20} /></i></Link>
      </section>

      <section className="sylas-home-hero">
        <div className="sylas-home-background" />
        <div className="container sylas-home-content">
          <div className="sylas-home-copy">
            <span className="eyebrow"><Bike size={17} /> La livraison, autrement</span>
            <h1><BrandName />,<br />votre partenaire de livraison <span>au Bénin.</span></h1>
            <p>Commandez, expédiez, suivez… en toute simplicité et en toute sécurité.</p>
            <div className="sylas-home-actions">
              <Link className="button primary large" to="/register?role=provider">Devenir livreur</Link>
            </div>
            <div className="sylas-home-proof">
              <span><ShieldCheck size={18} /> Livraisons sécurisées</span>
              <span><Clock3 size={18} /> Suivi en temps réel</span>
              <span><Headphones size={18} /> Assistance 24/7</span>
            </div>
          </div>
          <img className="sylas-home-courier" src="/images/sylas-home-courier.png" alt="Livreur Sylas prêt à prendre la route" />
        </div>
      </section>

      <section className="sylas-order-banner">
        <div className="container sylas-order-banner-inner">
          <PackageCheck size={46} />
          <div><h2>Commandez dès maintenant !</h2><p>Avec <BrandName />, vos livraisons sont entre de bonnes mains.</p></div>
          <Link className="button primary large" to="/tarifs#tarifs-services">Commander maintenant <ArrowRight size={18} /></Link>
        </div>
      </section>

    </>
  );
}
