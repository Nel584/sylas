import { ArrowRight, Bike, Clock3, Headphones, MapPin, PackageCheck, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandName from '../components/BrandName';

export default function HomePage() {
  return (
    <>
      <section className="sylas-home-hero">
        <div className="sylas-home-background" />
        <div className="container sylas-home-content">
          <div className="sylas-home-copy">
            <span className="eyebrow"><Bike size={17} /> La livraison, autrement</span>
            <h1><BrandName />,<br />votre partenaire de livraison <span>au Bénin.</span></h1>
            <p>Commandez, expédiez, suivez… en toute simplicité et en toute sécurité.</p>
            <div className="sylas-home-editorial">
              <p>Chaque trajet a un sens, chaque colis une destination.</p>
              <span>De la collecte à la réception, nous facilitons les échanges et rapprochons ceux qui comptent.</span>
            </div>
            <div className="sylas-home-actions">
              <Link className="button primary large" to="/register?role=provider">Devenir livreur</Link>
            </div>
            <div className="sylas-home-proof">
              <span><ShieldCheck size={18} /> Livraisons sécurisées</span>
              <span><Clock3 size={18} /> Suivi en temps réel</span>
              <span><Headphones size={18} /> Assistance 24/7</span>
            </div>
          </div>
          <div className="sylas-home-visual">
            <img className="sylas-home-courier" src="/images/sylas-home-hero.png" alt="Livreur Sylas à moto en ville" />
            <div className="sylas-home-tracking-card">
              <span className="sylas-home-tracking-icon"><MapPin size={18} /></span>
              <div>
                <strong>Colis en bonne route</strong>
                <p>Votre livraison avance, restez informé de son parcours.</p>
              </div>
              <span className="sylas-home-tracking-status" aria-label="Livraison en cours" />
            </div>
          </div>
        </div>
      </section>

      <div className="sylas-home-more">
        <div className="container sylas-home-more-inner">
          <img src="/images/sylas-about-courier.png" alt="Un livreur Sylas remet un colis à une cliente" />
          <div>
            <h2>Une expérience pensée pour tous.</h2>
            <p>Que vous envoyiez un document, receviez une commande ou développiez votre activité commerciale, Sylas vous accompagne à chaque étape.</p>
          </div>
        </div>
      </div>

      <section className="sylas-order-banner">
        <div className="container sylas-order-banner-inner">
          <PackageCheck size={46} />
          <div><h2>Commandez dès maintenant !</h2><p>Avec <BrandName />, vos livraisons sont entre de bonnes mains.</p></div>
              <Link className="button primary large" to="/tarifs#tarifs">Commander maintenant <ArrowRight size={18} /></Link>
        </div>
      </section>

    </>
  );
}
