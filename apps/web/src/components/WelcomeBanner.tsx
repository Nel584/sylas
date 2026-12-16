import { X } from 'lucide-react';
import { useApp } from '../lib/useApp';
import { useEffect, useState } from 'react';

export default function WelcomeBanner() {
  const { user, showToast } = useApp();
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!user) return;
    const key = `welcome-${user.id}-${user.role}`;
    const hasSeen = sessionStorage.getItem(key);
    if (!hasSeen) {
      setVisible(true);
      sessionStorage.setItem(key, 'true');
    }
  }, [user]);

  useEffect(() => {
    if (visible && user) {
      const roleMessages: Record<string, string> = {
        customer: `Bienvenue dans votre espace Particulier, ${user.name.split(' ')[0]} ! Créez votre première livraison en quelques clics et suivez son acheminement en temps réel.`,
        provider: `Bonjour ${user.name.split(' ')[0]} ! Prêt à livrer et à gagner avec Sylas ? Consultez les courses disponibles et acceptez celles qui vous arrangent.`,
        enterprise: `Bienvenue dans l'espace Entreprise, ${user.name.split(' ')[0]} ! Gérez vos livraisons professionnelles, suivez vos statistiques et simplifiez votre logistique au quotidien.`,
        admin: `Bonjour Sylas ! Bienvenue dans l'espace Administration. Vous avez une vue complète sur l'activité de la plateforme : livraisons, livreurs, paiements et rapports.`,
      };
      setMessage(roleMessages[user.role] || `Bienvenue sur Sylas, ${user.name.split(' ')[0]} !`);
    }
  }, [visible, user]);

  if (!visible || !user) return null;

  const handleDismiss = () => {
    setVisible(false);
  };

  return (
    <div className="welcome-banner" role="status" aria-live="polite">
      <div className="welcome-banner-content">
        <span className="welcome-banner-icon">✨</span>
        <p>{message}</p>
      </div>
      <button className="welcome-banner-dismiss" onClick={handleDismiss} aria-label="Fermer le message de bienvenue">
        <X size={18} />
      </button>
    </div>
  );
}