import type { AppointmentStatus } from '../lib/types';
import { statusLabel } from '../lib/format';

const customerStatusLabels: Record<AppointmentStatus, string> = {
  failed: 'Échouée',
  pending: 'En attente d’un livreur',
  confirmed: 'Acceptée',
  in_progress: 'En cours',
  completion_requested: 'Livrée, en attente de confirmation',
  completed: 'Terminée',
  cancelled: 'Annulée',
};

export default function StatusBadge({ status, customerView = false }: { status: AppointmentStatus; customerView?: boolean }) {
  return <span className={`status-badge ${status}`}>{customerView ? customerStatusLabels[status] : statusLabel(status)}</span>;
}
