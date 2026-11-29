import { useCallback } from 'react';
import { hasAnyPermission, hasPermission, type Permission } from '@clinic-os/permissions';
import type { UserRole } from '@clinic-os/shared-types';
import { useAuthStore } from '@/stores/authStore';

export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const login = useAuthStore((s) => s.login);
  const logout = useAuthStore((s) => s.logout);
  const refresh = useAuthStore((s) => s.refresh);
  const updateUser = useAuthStore((s) => s.updateUser);

  const can = useCallback(
    (required: Permission | readonly Permission[]): boolean => {
      if (!user) return false;
      if (user.role === 'clinic_owner') return true;
      return hasPermission(user.permissions ?? [], required);
    },
    [user]
  );

  const canAny = useCallback(
    (required: readonly Permission[]): boolean => {
      if (!user) return false;
      if (user.role === 'clinic_owner') return true;
      return hasAnyPermission(user.permissions ?? [], required);
    },
    [user]
  );

  const isRole = useCallback(
    (...roles: UserRole[]): boolean => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user]
  );

  return {
    user,
    accessToken,
    isAuthenticated,
    isLoading,
    login,
    logout,
    refresh,
    updateUser,
    can,
    canAny,
    isRole
  };
}
