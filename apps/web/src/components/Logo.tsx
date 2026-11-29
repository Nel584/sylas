import { Link } from 'react-router-dom';

export default function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <Link className="logo" to="/" aria-label="Accueil SYLAS">
      <img className={light ? 'logo-image light' : 'logo-image'} src={light ? '/images/sylas-logo-white.png' : '/images/sylas-logo.png'} alt={compact ? 'SYLAS' : 'SYLAS, votre partenaire de livraison'} />
    </Link>
  );
}
