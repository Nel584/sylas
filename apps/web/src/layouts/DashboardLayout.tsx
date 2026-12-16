import { BarChart3, Bell, Bike, Building2, CalendarDays, ChartNoAxesCombined, ChevronDown, ClipboardList, Clock3, FilePlus2, Home, LifeBuoy, LogOut, MapPin, Menu, PackageCheck, Settings, UserRound, UsersRound, WalletCards, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import BrandName from '../components/BrandName';
import Logo from '../components/Logo';
import MobileBottomNav from '../components/MobileBottomNav';
import WelcomeBanner from '../components/WelcomeBanner';
import { useApp } from '../lib/useApp';
import { isCustomerRole } from '../lib/roles';

export default function DashboardLayout() {
  const { user, logout, notifications } = useApp();
  const [open, setOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const navigate = useNavigate();
  if (!user) return null;
  const displayUserName = user.role === 'admin' ? 'Sylas' : user.name;
  const displayAvatar = user.role === 'admin' ? 'SY' : user.avatar;
  const mobileViewport = window.matchMedia('(max-width: 900px)').matches;
  const isEnterprise = user.role === 'enterprise';
  const customerWorkspace = isCustomerRole(user.role) && !isEnterprise;
  const collapsibleWorkspace = user.role === 'provider' || user.role === 'admin' || isEnterprise;

  const links = isEnterprise
    ? [
        { to: '/app/enterprise', icon: Home, label: 'Tableau de bord' },
        { to: '/app/enterprise/profile', icon: Building2, label: "Profil de l'entreprise" },
        { to: '/app/enterprise/deliveries', icon: PackageCheck, label: 'Gestion des livraisons' },
        { to: '/app/enterprise/deliveries/new', icon: FilePlus2, label: 'Créer une livraison' },
        { to: '/app/enterprise/tracking', icon: MapPin, label: 'Suivi des livraisons' },
        { to: '/app/enterprise/payments', icon: WalletCards, label: 'Paiements et factures' },
        { to: '/app/enterprise/analytics', icon: ChartNoAxesCombined, label: 'Statistiques et rapports' },
      ]
    : customerWorkspace
    ? [
        { to: '/app/customer', icon: Home, label: 'Tableau de bord' },
        { to: '/app/customer/create', icon: FilePlus2, label: 'Créer une livraison' },
        { to: '/app/customer/deliveries', icon: CalendarDays, label: 'Mes livraisons' },
        { to: '/app/customer/payments', icon: WalletCards, label: 'Mes paiements' },
        { to: '/app/customer/profile', icon: UserRound, label: 'Mon profil' },
        { to: '/app/customer/help', icon: LifeBuoy, label: 'Aide et assistance' },
      ]
    : user.role === 'provider'
      ? [
          { to: '/app/provider', icon: Home, label: 'Tableau de bord' },
          { to: '/app/provider/courses', icon: Bike, label: 'Mes courses' },
          { to: '/app/provider/livraisons', icon: PackageCheck, label: 'Mes livraisons' },
          { to: '/app/provider/revenus', icon: BarChart3, label: 'Mes revenus' },
          { to: '/app/provider/historique', icon: Clock3, label: 'Mon historique' },
          { to: '/app/provider/profil', icon: UserRound, label: 'Mon profil' },
          { to: '/app/provider/parametres', icon: Settings, label: 'Paramètres' },
          { to: '/app/provider/aide', icon: LifeBuoy, label: 'Centre d’aide et support' },
        ]
      : [
          { to: '/app/admin', icon: Home, label: 'Tableau de bord' },
          { to: '/app/admin/users', icon: UsersRound, label: 'Gestion des comptes' },
          { to: '/app/admin/profile', icon: UserRound, label: 'Profil entreprise' },
          { to: '/app/admin/deliveries', icon: PackageCheck, label: 'Gestion des livraisons' },
          { to: '/app/admin/deliveries/new', icon: FilePlus2, label: 'Création de livraison' },
          { to: '/app/admin/drivers', icon: UsersRound, label: 'Livreurs affectés' },
          { to: '/app/admin/tracking', icon: MapPin, label: 'Suivi des livraisons' },
          { to: '/app/admin/payments', icon: WalletCards, label: 'Paiements et factures' },
          { to: '/app/admin/analytics', icon: ChartNoAxesCombined, label: 'Statistiques et rapports' },
          { to: '/app/admin/operations', icon: ClipboardList, label: 'Incidents et registres' },
        ];

  const signOut = () => {
    logout();
    setLogoutConfirmOpen(false);
    navigate('/');
  };

  return (
    <div className={`${user.role === 'provider' ? 'dashboard-shell provider-shell' : user.role === 'admin' || isEnterprise ? `dashboard-shell admin-shell${isEnterprise ? ' enterprise-shell' : ''}` : 'dashboard-shell'}${collapsibleWorkspace && sidebarCollapsed ? user.role === 'provider' ? ' provider-sidebar-collapsed' : ' admin-sidebar-collapsed' : ''}`}>
      <aside className={open ? 'dashboard-sidebar open' : 'dashboard-sidebar'}>
        <div className="sidebar-top"><Logo light={user.role !== 'admin'} /><button className="mobile-menu" onClick={() => setOpen(false)} aria-label="Fermer le menu"><X /></button></div>
        {user.role !== 'provider' && <div className="workspace-chip"><span className="avatar">{user.avatar}</span><div><strong>{user.name}</strong><small>{isEnterprise ? 'Espace entreprise' : customerWorkspace ? 'Espace client' : 'Administration'}</small></div></div>}
        <nav className="sidebar-nav">
          <span className="sidebar-label">{user.role === 'provider' ? 'Mon espace livreur' : isEnterprise ? 'Espace entreprise' : 'Mon espace'}</span>
          {links.map(({ to, icon: Icon, label }) => <NavLink key={to} to={to} end={to === '/app/customer' || to === '/app/provider' || to === '/app/admin' || to === '/app/admin/users' || to === '/app/enterprise' || to === '/app/admin/deliveries' || to === '/app/admin/deliveries/new'} onClick={() => setOpen(false)}><Icon size={19} /><span>{label}</span></NavLink>)}
          {user.role === 'provider' && <button className="provider-sidebar-logout" onClick={() => setLogoutConfirmOpen(true)}><LogOut size={19} /><span>Se déconnecter</span></button>}
        </nav>
        {(user.role === 'provider' || isEnterprise) && <Link className="provider-help-card" to={isEnterprise ? '/contact' : '/app/provider/aide'}><LifeBuoy size={28} /><strong>Besoin d’aide ?</strong><span>Notre équipe est là pour vous accompagner.</span><small>Contacter le support</small></Link>}
        {user.role !== 'provider' && <div className="sidebar-footer"><Link to="/"><Home size={18} /> Accueil <BrandName /></Link><button onClick={() => setLogoutConfirmOpen(true)}><LogOut size={18} /> Se déconnecter</button></div>}
      </aside>
      <div className="dashboard-main">
        <header className="dashboard-header">
          <button className="mobile-menu provider-menu-toggle" onClick={() => {
            if (mobileViewport) setOpen((value) => !value);
            else if (collapsibleWorkspace) setSidebarCollapsed((value) => !value);
          }} aria-label={mobileViewport ? open ? 'Fermer le menu' : 'Ouvrir le menu' : sidebarCollapsed ? 'Développer le menu' : 'Réduire le menu'} aria-expanded={mobileViewport ? open : collapsibleWorkspace && !sidebarCollapsed}><Menu /></button>
          <div className="dashboard-header-title"><small><BrandName /></small><strong>{user.role === 'provider' ? 'Espace livreur' : isEnterprise ? 'Espace entreprise' : 'Votre espace'}</strong></div>
          <div className="dashboard-header-actions">
            <div className="provider-notification-wrap">
              <button className="icon-button provider-notification-button" onClick={() => setNotificationsOpen((value) => !value)} aria-label="Afficher les notifications" aria-expanded={notificationsOpen}>
                <Bell size={19} />{notifications.some((item) => !item.read) && <span>{notifications.filter((item) => !item.read).length}</span>}
              </button>
              {notificationsOpen && <div className="provider-notification-menu"><strong>Notifications</strong>{notifications.length ? notifications.slice(0, 5).map((notification) => <div key={notification.id}><b>{notification.title}</b><span>{notification.message}</span><small>{notification.time}</small></div>) : <p>Aucune notification pour le moment.</p>}</div>}
            </div>
            {user.role === 'provider'
              ? <div className="provider-account-wrap">
                  <button className="provider-user-chip" onClick={() => setAccountMenuOpen((value) => !value)} aria-expanded={accountMenuOpen} aria-label="Options du compte"><span className="avatar small">{user.avatar}</span><span><strong>{user.name}</strong><small>Livreur <BrandName /></small></span><ChevronDown size={16} /></button>
                  {accountMenuOpen && <div className="provider-account-menu"><Link to="/app/provider/profil" onClick={() => setAccountMenuOpen(false)}><UserRound size={16} /> Mon profil</Link><Link to="/app/provider/parametres" onClick={() => setAccountMenuOpen(false)}><Settings size={16} /> Paramètres</Link><button onClick={() => { setAccountMenuOpen(false); setLogoutConfirmOpen(true); }}><LogOut size={16} /> Se déconnecter</button></div>}
                </div>
              : <><div className="provider-user-chip"><span className="avatar small">{displayAvatar}</span><span><strong>{displayUserName}</strong><small>{user.role === 'admin' ? 'Espace admin' : isEnterprise ? 'Entreprise' : user.role}</small></span></div><button className="provider-profile-menu" onClick={() => setLogoutConfirmOpen(true)} aria-label="Options du compte"><LogOut size={17} /></button></>}
          </div>
        </header>
        <WelcomeBanner />
        <main className="dashboard-content">
          {user.email.endsWith('@demo.sylas.local') && <aside className="sylas-demo-banner" role="note">
            <strong>Jeu de démonstration</strong>
            <span>Les commandes, affectations et registres sont des exemples enregistrés et modifiables. Aucun paiement ni position GPS réelle n’est simulé.</span>
          </aside>}
          <Outlet />
        </main>
      </div>
      {customerWorkspace && <MobileBottomNav />}
      {logoutConfirmOpen && <div className="provider-logout-backdrop"><section className="provider-logout-dialog" role="dialog" aria-modal="true" aria-labelledby="provider-logout-title"><span><LogOut size={36} /></span><h2 id="provider-logout-title">Se déconnecter ?</h2><p>Êtes-vous sûr de vouloir vous déconnecter de votre compte <BrandName /> ?</p><div><button className="button secondary" onClick={() => setLogoutConfirmOpen(false)}><X size={18} /> Annuler</button><button className="button primary" onClick={signOut}><LogOut size={18} /> Se déconnecter</button></div></section></div>}
    </div>
  );
}
