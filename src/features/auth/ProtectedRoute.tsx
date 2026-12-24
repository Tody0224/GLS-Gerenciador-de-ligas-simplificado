import React, { useEffect } from 'react';
import { useAuthStore } from '../../store/useAuthStore';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const session = useAuthStore((state) => state.session);
  const enterGuestMode = useAuthStore((state) => state.enterGuestMode);

  useEffect(() => {
    if (!session) {
      void enterGuestMode();
    }
  }, [session, enterGuestMode]);

  return <>{children}</>;
};
