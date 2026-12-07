import { Facebook, Instagram, Linkedin, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supportEmail } from '../lib/contactInfo';
import BrandName from './BrandName';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Logo />
          <p>Vos livraisons simplement, rapidement et en toute sécurité partout au Bénin.</p>
          <div className="socials"><a href="#"><Instagram size={18} /></a><a href="#"><Facebook size={18} /></a><a href="#"><Linkedin size={18} /></a></div>
        </div>
        <div><h4><BrandName /></h4><Link to="/about">À propos</Link><Link to="/tarifs">Tarifs</Link><Link to="/contact">FAQ &amp; aide</Link></div>
        <div><h4>Votre compte</h4><Link to="/register">Créer un compte</Link><Link to="/register?role=provider">Devenir livreur</Link><Link to="/login">Se connecter</Link></div>
        <div><h4>Contact</h4><span><Phone size={16} /> +229 01 67 89 10 10</span><a className="footer-email" href={`mailto:${supportEmail}`}><Mail size={16} /> {supportEmail}</a><span><MapPin size={16} /> Cotonou, Bénin</span></div>
      </div>
      <div className="container footer-bottom"><span>© 2026 <BrandName />. Tous droits réservés.</span><div><Link to="/contact">Confidentialité</Link><Link to="/contact">Conditions d’utilisation</Link></div></div>
    </footer>
  );
}
