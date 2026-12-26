'use client';

import { createContext, useContext, useMemo, useCallback } from 'react';
import { DashboardRole } from '@prisma/client';
import { Permission, hasPermission } from '@/lib/permissions';

type DashboardAuthContextValue = {
  isDemo: boolean;
  role: DashboardRole;
  hasPermission: (permission: Permission) => boolean; // Returns false if demo mode
  canMutate: boolean;
  /** Whether pages have revenue to show. Says more than canViewRevenue, which only knows the role. */
  showsRevenue: boolean;
};

const DashboardAuthContext = createContext<DashboardAuthContextValue | null>(null);

type DashboardAuthProviderProps = {
  isDemo: boolean;
  role: DashboardRole;
  showsRevenue?: boolean;
  children: React.ReactNode;
};

export function DashboardAuthProvider({
  isDemo,
  role,
  showsRevenue = false,
  children,
}: DashboardAuthProviderProps) {
  const hasPermissionCheck = useCallback(
    (permission: Permission): boolean => {
      if (isDemo) return false;
      return hasPermission(role, permission);
    },
    [isDemo, role],
  );

  const value = useMemo<DashboardAuthContextValue>(
    () => ({
      isDemo,
      role,
      hasPermission: hasPermissionCheck,
      canMutate: !isDemo && role !== 'viewer',
      showsRevenue,
    }),
    [isDemo, role, hasPermissionCheck, showsRevenue],
  );

  return <DashboardAuthContext.Provider value={value}>{children}</DashboardAuthContext.Provider>;
}

export function useDashboardAuth(): DashboardAuthContextValue {
  const context = useContext(DashboardAuthContext);
  if (!context) {
    throw new Error('useDashboardAuth must be used within a DashboardAuthProvider');
  }
  return context;
}
