import { ClipboardList, CreditCard, FilePlus2, Home, UserRound } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useApp } from '../lib/useApp';
import { dashboardPathFor, isCustomerRole } from '../lib/roles';

export default function MobileBottomNav() {
  const { user } = useApp();
  const accountPath = user ? dashboardPathFor(user.role) : '/login';
  const customer = Boolean(user && isCustomerRole(user.role));
  const workPath = customer ? '/app/customer/deliveries' : user ? accountPath : '/login?next=%2Fapp%2Fappointments';
  const workLabel = user?.role === 'provider' ? 'Livraisons' : 'Mes livraisons';
  const items = [
    { to: '/', label: 'Accueil', icon: Home, end: true },
    customer
      ? { to: '/app/customer/create', label: 'Créer', icon: FilePlus2, end: false }
      : { to: workPath, label: workLabel, icon: ClipboardList, end: false },
    customer
      ? { to: '/app/customer/payments', label: 'Paiements', icon: CreditCard, end: false }
      : { to: '/tarifs#tarifs', label: 'Tarifs', icon: UserRound, end: false },
    { to: customer ? '/app/customer/profile' : accountPath, label: customer ? 'Profil' : 'Compte', icon: UserRound, end: false },
  ];

  return (
    <nav className="sylas-mobile-nav" aria-label="Navigation principale mobile">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={label} to={to} end={end} className={({ isActive }) => isActive ? 'active' : ''}>
          <Icon size={21} strokeWidth={2.5} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
