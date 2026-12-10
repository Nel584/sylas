export const allowedTransitions = {
  pending: ['confirmed', 'cancelled', 'failed'],
  confirmed: ['in_progress', 'cancelled', 'failed'],
  in_progress: ['completion_requested', 'failed'],
  completion_requested: ['completed', 'failed'],
  completed: [],
  failed: [],
  cancelled: [],
};

const roleTransitions = {
  customer: {
    pending: ['cancelled'],
    confirmed: ['cancelled'],
    in_progress: [],
    completion_requested: ['completed'],
    completed: [],
    cancelled: [],
  },
  enterprise: {
    pending: ['cancelled'],
    confirmed: ['cancelled'],
    in_progress: [],
    completion_requested: ['completed'],
    completed: [],
    cancelled: [],
  },
  provider: {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['in_progress', 'cancelled'],
    in_progress: ['completion_requested'],
    completion_requested: [],
    completed: [],
    cancelled: [],
  },
  admin: {
    pending: ['confirmed', 'cancelled', 'failed'],
    confirmed: ['cancelled', 'failed'],
    in_progress: ['failed'],
    completion_requested: ['completed', 'failed'],
    completed: [],
    failed: [],
    cancelled: [],
  },
};

export function canTransition(from, to) {
  return allowedTransitions[from]?.includes(to) ?? false;
}

export function canRoleTransition(role, from, to) {
  return roleTransitions[role]?.[from]?.includes(to) ?? false;
}
