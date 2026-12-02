import type { Role } from './types';

export const dashboardPathFor = (role: Role) => {
  if (role === 'provider') return '/app/provider';
  if (role === 'admin') return '/app/admin';
  if (role === 'enterprise') return '/app/enterprise';
  return '/app/customer';
};

export const isCustomerRole = (role: Role) => role === 'customer' || role === 'enterprise';
