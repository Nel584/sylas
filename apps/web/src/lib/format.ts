import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

export const money = (value: number) => new Intl.NumberFormat('fr-BJ', {
  style: 'currency',
  currency: 'XOF',
  maximumFractionDigits: 0,
}).format(value);

export const prettyDate = (date: string) => format(parseISO(date), 'EEE d MMM yyyy', { locale: fr });

const appointmentStatusLabels: Record<string, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  in_progress: 'En cours',
  completion_requested: 'À confirmer',
  completed: 'Livrée',
  cancelled: 'Annulée',
};

export const statusLabel = (status: string) => appointmentStatusLabels[status] ?? status.replaceAll('_', ' ');
