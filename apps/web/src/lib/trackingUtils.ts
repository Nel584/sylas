import { formatAddress } from './format';
import type { Appointment, AppointmentStatus } from './types';

export const activeDeliveryStatuses: AppointmentStatus[] = ['pending', 'confirmed', 'in_progress', 'completion_requested'];
export const inProgressDeliveryStatuses: AppointmentStatus[] = ['confirmed', 'in_progress', 'completion_requested'];
export const terminalDeliveryStatuses: AppointmentStatus[] = ['completed', 'failed', 'cancelled'];

export function beninDateTime(value: string | null | undefined, emptyLabel = 'Non enregistré'): string {
  if (!value) return emptyLabel;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return emptyLabel;
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Africa/Porto-Novo',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(parsed);
}

export function statusEventAt(job: Appointment, targetStatus: AppointmentStatus): string | null {
  const match = job.statusHistory.find((entry) => entry.status === targetStatus);
  return match?.changedAt ?? null;
}

export function actualPickupAt(job: Appointment): string | null {
  return job.actualStartAt ?? statusEventAt(job, 'in_progress');
}

export function actualDropoffAt(job: Appointment): string | null {
  return job.actualEndAt ?? statusEventAt(job, 'completed') ?? statusEventAt(job, 'completion_requested');
}

export function scheduledEndTimestamp(job: Appointment): number | null {
  const cleanTime = job.time.slice(0, 5);
  const parsed = new Date(`${job.date}T${cleanTime}:00+01:00`).getTime();
  if (Number.isNaN(parsed)) return null;
  const durationMinutes = job.serviceDurationMinutes > 0 ? job.serviceDurationMinutes : 60;
  return parsed + durationMinutes * 60_000;
}

export function isDeliveryLate(job: Appointment, nowMs = Date.now()): boolean {
  if (job.status === 'completed') return job.isLate === true;
  if (!activeDeliveryStatuses.includes(job.status)) return false;
  const deadline = scheduledEndTimestamp(job);
  return deadline !== null && nowMs > deadline;
}

export function pickupAddressLabel(job: Appointment): string {
  const structured = formatAddress(job.pickupAddress, job.pickupDistrict, job.pickupCity);
  return structured || 'Point de récupération non détaillé';
}

export function destinationAddressLabel(job: Appointment): string {
  const structured = formatAddress(job.destinationAddress, job.destinationDistrict, job.destinationCity);
  return structured || job.address || 'Destination non renseignée';
}

export function formatDurationBetween(startIso: string | null, endIso: string | null): string {
  if (!startIso || !endIso) return '—';
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return '—';
  const minutes = Math.round((end - start) / 60_000);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours > 0 ? `${hours} h ${String(remainder).padStart(2, '0')} min` : `${minutes} min`;
}
