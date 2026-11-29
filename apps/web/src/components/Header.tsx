import { Bell, Building2, ChevronDown, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import Logo from './Logo';
import { useApp } from '../lib/AppContext';
import { dashboardPathFor } from '../lib/roles';

export default function Header() {
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  const { user, authenticated, notifications, logout } = useApp();
  const unread = notifications.filter((item) => !item.read).length;
  const dashboardPath = user ? dashboardPathFor(user.role) : '/login';

  const signOut = () => {
    logout();
    setProfileOpen(false);
    navigate('/');
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Logo />
        <nav className={open ? 'main-nav open' : 'main-nav'}>
          <NavLink to="/" end onClick={() => setOpen(false)}>Accueil</NavLink>
          <NavLink to="/tarifs" onClick={() => setOpen(false)}>Tarifs</NavLink>
          <NavLink to="/about" onClick={() => setOpen(false)}>À propos</NavLink>
          <NavLink to="/contact" onClick={() => setOpen(false)}>Contact</NavLink>
        </nav>
        <div className="header-actions">
          <Link className="admin-site-workspace" to="/app/admin" aria-label="Accéder à l’espace administrateur" title="Espace administrateur">
            <Building2 size={18} /><span>Espace admin</span>
          </Link>
          {user ? (
            <>
              <Link className="icon-button notification-button" to={dashboardPath} aria-label="Notifications">
                <Bell size={19} />{unread > 0 && <span>{unread}</span>}
              </Link>
              <div className="profile-menu-wrap">
                <button className="profile-button" type="button" onClick={() => setProfileOpen((value) => !value)}>
                  <span className="avatar small">{user.avatar}</span>
                  <span className="profile-copy"><strong>{user.name.split(' ')[0]}</strong><small>{user.role}</small></span>
                  <ChevronDown size={15} />
                </button>
                {profileOpen && (
                  <div className="profile-menu">
                    <div className="profile-summary"><strong>{authenticated ? 'Signed-in account' : 'Account'}</strong><span>{user.email}</span></div>
                      <Link to={dashboardPath} onClick={() => setProfileOpen(false)}>Mon espace</Link>
                      <button onClick={signOut}>Se déconnecter</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="guest-actions">
              <Link className="button account-link" to="/login">Se connecter <ChevronDown size={14} /></Link>
            </div>
          )}
          <button className="mobile-menu" type="button" onClick={() => setOpen((value) => !value)} aria-label="Toggle menu">
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
