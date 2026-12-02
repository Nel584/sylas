import { ClipboardList, Home, MapPin, UserRound } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useApp } from '../lib/useApp';
import { dashboardPathFor, isCustomerRole } from '../lib/roles';

export default function MobileBottomNav() {
  const { user } = useApp();
  const accountPath = user ? dashboardPathFor(user.role) : '/login';
  const workPath = user && isCustomerRole(user.role) ? '/app/appointments' : user ? accountPath : '/login?next=%2Fapp%2Fappointments';
  const workLabel = user?.role === 'provider' ? 'Livraisons' : 'Mes courses';
  const items = [
    { to: '/', label: 'Accueil', icon: Home, end: true },
    { to: workPath, label: workLabel, icon: ClipboardList, end: false },
    { to: '/tarifs#tarifs', label: 'Tarifs', icon: MapPin, end: false },
    { to: accountPath, label: 'Compte', icon: UserRound, end: false },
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
