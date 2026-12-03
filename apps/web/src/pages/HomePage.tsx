import { ArrowRight, Bike, Clock3, Headphones, PackageCheck, ShieldCheck } from 'lucide-react';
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
