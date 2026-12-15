import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './lib/AppContext';
import { useApp } from './lib/useApp';
import type { Role } from './lib/types';
import { dashboardPathFor } from './lib/roles';
import HomePage from './pages/HomePage';
import DashboardPage from './pages/DashboardPage';
import ProviderPage from './pages/ProviderPage';
import AdminPage from './pages/AdminPage';
import AdminOperationsPage from './pages/AdminOperationsPage';
import EnterprisePage from './pages/EntreprisePage';
import AppointmentsPage from './pages/AppointmentsPage';
import CustomerCreatePage from './pages/CustomerCreatePage';
import CustomerPaymentsPage from './pages/CustomerPaymentsPage';
import CustomerProfilePage from './pages/CustomerProfilePage';
import CustomerHelpPage from './pages/CustomerHelpPage';
import AuthPage from './pages/AuthPage';
import PasswordRecoveryPage from './pages/PasswordRecoveryPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import TariffsPage from './pages/TariffsPage';
import MainLayout from './layouts/MainLayout';
import DashboardLayout from './layouts/DashboardLayout';
import BookingDrawer from './components/BookingDrawer';
import Toast from './components/Toast';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, initializing } = useApp();
  const location = useLocation();
  if (initializing) return <div className="route-loading">Chargement de votre espace…</div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  return children;
}

function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useApp();
  if (!user) return null;
  if (!roles.includes(user.role)) return <Navigate to={dashboardPathFor(user.role)} replace />;
  return children;
}

function WorkspaceHome() {
  const { user } = useApp();
  return user ? <Navigate to={dashboardPathFor(user.role)} replace /> : null;
}

export default function App() {
  return (
    <AppProvider>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="services" element={<Navigate to="/tarifs#tarifs" replace />} />
          <Route path="tarifs" element={<TariffsPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="login" element={<AuthPage />} />
          <Route path="register" element={<AuthPage />} />
          <Route path="mot-de-passe-oublie" element={<PasswordRecoveryPage />} />
        </Route>
        <Route path="app" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
          <Route index element={<WorkspaceHome />} />
          <Route path="customer" element={<RoleGate roles={['customer']}><DashboardPage /></RoleGate>} />
          <Route path="customer/create" element={<RoleGate roles={['customer']}><CustomerCreatePage /></RoleGate>} />
          <Route path="customer/deliveries" element={<RoleGate roles={['customer']}><AppointmentsPage /></RoleGate>} />
          <Route path="customer/payments" element={<RoleGate roles={['customer']}><CustomerPaymentsPage /></RoleGate>} />
          <Route path="customer/profile" element={<RoleGate roles={['customer']}><CustomerProfilePage /></RoleGate>} />
          <Route path="customer/help" element={<RoleGate roles={['customer']}><CustomerHelpPage /></RoleGate>} />
          <Route path="appointments" element={<RoleGate roles={['customer']}><AppointmentsPage /></RoleGate>} />
          <Route path="enterprise" element={<RoleGate roles={['enterprise']}><EnterprisePage /></RoleGate>} />
          <Route path="enterprise/profile" element={<RoleGate roles={['enterprise']}><EnterprisePage /></RoleGate>} />
          <Route path="enterprise/deliveries" element={<RoleGate roles={['enterprise']}><EnterprisePage /></RoleGate>} />
          <Route path="enterprise/deliveries/new" element={<RoleGate roles={['enterprise']}><EnterprisePage /></RoleGate>} />
          <Route path="enterprise/tracking" element={<RoleGate roles={['enterprise']}><EnterprisePage /></RoleGate>} />
          <Route path="enterprise/payments" element={<RoleGate roles={['enterprise']}><EnterprisePage /></RoleGate>} />
          <Route path="enterprise/analytics" element={<RoleGate roles={['enterprise']}><EnterprisePage /></RoleGate>} />
          <Route path="provider" element={<RoleGate roles={['provider']}><ProviderPage /></RoleGate>} />
          <Route path="provider/courses" element={<RoleGate roles={['provider']}><ProviderPage /></RoleGate>} />
          <Route path="provider/livraisons" element={<RoleGate roles={['provider']}><ProviderPage /></RoleGate>} />
          <Route path="provider/revenus" element={<RoleGate roles={['provider']}><ProviderPage /></RoleGate>} />
          <Route path="provider/historique" element={<RoleGate roles={['provider']}><ProviderPage /></RoleGate>} />
          <Route path="provider/profil" element={<RoleGate roles={['provider']}><ProviderPage /></RoleGate>} />
          <Route path="provider/parametres" element={<RoleGate roles={['provider']}><ProviderPage /></RoleGate>} />
          <Route path="provider/aide" element={<RoleGate roles={['provider']}><ProviderPage /></RoleGate>} />
          <Route path="admin" element={<RoleGate roles={['admin']}><AdminPage /></RoleGate>} />
          <Route path="admin/users" element={<RoleGate roles={['admin']}><AdminPage /></RoleGate>} />
          <Route path="admin/profile" element={<RoleGate roles={['admin']}><AdminPage /></RoleGate>} />
          <Route path="admin/deliveries" element={<RoleGate roles={['admin']}><AdminPage /></RoleGate>} />
          <Route path="admin/deliveries/new" element={<RoleGate roles={['admin']}><AdminPage /></RoleGate>} />
          <Route path="admin/drivers" element={<RoleGate roles={['admin']}><AdminPage /></RoleGate>} />
          <Route path="admin/tracking" element={<RoleGate roles={['admin']}><AdminPage /></RoleGate>} />
          <Route path="admin/payments" element={<RoleGate roles={['admin']}><AdminPage /></RoleGate>} />
          <Route path="admin/analytics" element={<RoleGate roles={['admin']}><AdminPage /></RoleGate>} />
          <Route path="admin/operations" element={<RoleGate roles={['admin']}><AdminOperationsPage /></RoleGate>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BookingDrawer />
      <Toast />
    </AppProvider>
  );
}



