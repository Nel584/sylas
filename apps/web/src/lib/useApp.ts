import { useContext } from 'react';
import { AppContext } from './appContextState';

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
