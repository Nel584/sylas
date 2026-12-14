import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { CourierTransport, PackageType } from './types';

export const money = (value: number | null | undefined) => value == null
  ? 'À confirmer'
  : new Intl.NumberFormat('fr-BJ', {
      style: 'currency',
      currency: 'XOF',
      maximumFractionDigits: 0,
    }).format(value);

export const formatAddress = (...parts: Array<string | null | undefined>) => parts
  .map((part) => part?.trim())
  .filter((part): part is string => Boolean(part))
  .join(', ');

const packageTypeLabels: Record<PackageType, string> = {
  document: 'Document',
  small: 'Petit colis',
  medium: 'Colis moyen',
  large: 'Colis volumineux',
};

export const packageTypeLabel = (packageType: PackageType | '') => packageType
  ? packageTypeLabels[packageType]
  : 'Non précisé';

const transportModeLabels: Record<CourierTransport, string> = {
  motorcycle: 'Moto',
  bicycle: 'Vélo',
  car: 'Voiture',
};

export const transportModeLabel = (mode: CourierTransport | '') => mode
  ? transportModeLabels[mode]
  : 'Non précisé';

export const prettyDate = (date: string) => format(parseISO(date), 'EEE d MMM yyyy', { locale: fr });

const appointmentStatusLabels: Record<string, string> = {
  failed: 'Échouée',
  pending: 'En attente',
  confirmed: 'Confirmée',
  in_progress: 'En cours',
  completion_requested: 'À confirmer',
  completed: 'Livrée',
  cancelled: 'Annulée',
};

export const statusLabel = (status: string) => appointmentStatusLabels[status] ?? status.replaceAll('_', ' ');
