import { Outlet } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import MobileBottomNav from '../components/MobileBottomNav';

export default function MainLayout() {
  return <><Header /><main className="site-main"><Outlet /></main><Footer /><MobileBottomNav /></>;
}
