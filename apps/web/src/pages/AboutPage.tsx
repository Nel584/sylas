import { ArrowRight, Eye, Gem, ShieldCheck, Target } from 'lucide-react';
import { Link } from 'react-router-dom';

const values = [
  { icon: Target, title: 'Notre mission', text: 'Simplifier la livraison au Bénin avec un service rapide, sûr et accessible à tous.' },
  { icon: Eye, title: 'Notre vision', text: 'Devenir la référence de la livraison au Bénin et en Afrique de l’Ouest.' },
  { icon: Gem, title: 'Nos valeurs', text: 'Rapidité, sécurité, engagement et proximité à chaque livraison.' },
];

export default function AboutPage() {
  return (
    <div className="sylas-public-page">
      <section className="sylas-story-hero">
        <div className="container sylas-story-inner">
          <div className="sylas-story-copy">
            <span className="eyebrow">À propos de SYLAS</span>
            <h1>Plus qu’un service,<br />un <span>partenaire de confiance.</span></h1>
            <p>SYLAS est une solution moderne de livraison, pensée pour vous offrir un service rapide, sécurisé et accessible partout au Bénin.</p>
            <Link className="button primary" to="/services">Découvrir nos services <ArrowRight size={18} /></Link>
          </div>
          <img src="/images/sylas-about-courier.png" alt="Un livreur SYLAS au Bénin" />
        </div>
      </section>
      <section className="container sylas-values-grid" aria-label="Notre mission, notre vision et nos valeurs">
        {values.map(({ icon: Icon, title, text }) => (
          <article className="sylas-value-card" key={title}>
            <Icon size={42} strokeWidth={2.2} />
            <div><h2>{title}</h2><p>{text}</p></div>
          </article>
        ))}
      </section>
      <section className="sylas-about-priority">
        <div className="container sylas-priority-inner">
          <div><span className="eyebrow">Pourquoi choisir SYLAS ?</span><h2>Votre satisfaction est notre priorité.</h2><p>Une équipe engagée vous accompagne à chaque étape, de la prise en charge jusqu’à la réception de votre colis.</p><Link className="button primary" to="/services">Commencer dès maintenant <ArrowRight size={18} /></Link></div>
          <ul><li><ShieldCheck /> Livraison rapide et sécurisée</li><li><ShieldCheck /> Suivi en temps réel</li><li><ShieldCheck /> Couverture nationale</li><li><ShieldCheck /> Service client réactif</li></ul>
        </div>
      </section>
    </div>
  );
}
