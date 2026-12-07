import type { MobileMoneyOperator, MobileMoneyPaymentStatus } from './types';

export const mobileMoneyOperators: Array<{ id: MobileMoneyOperator; label: string }> = [
  { id: 'mtn', label: 'MTN Mobile Money' },
  { id: 'moov', label: 'Moov Money' },
  { id: 'celtiis', label: 'Celtiis' },
];

export const mobileMoneyOperatorLabels: Record<MobileMoneyOperator, string> = {
  mtn: 'MTN Mobile Money',
  moov: 'Moov Money',
  celtiis: 'Celtiis',
};

export const mobileMoneyStatusLabels: Record<MobileMoneyPaymentStatus, string> = {
  pending: 'En attente de confirmation',
  paid: 'Payé',
  failed: 'Échoué',
  refunded: 'Remboursé',
};

export const preferredOperatorKey = 'sylas_preferred_mobile_money_operator';
