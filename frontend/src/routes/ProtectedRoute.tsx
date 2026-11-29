import * as React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { Permission } from '@clinic-os/permissions';
import type { UserRole } from '@clinic-os/shared-types';
import { useAuth } from '@/hooks/useAuth';
import { EmptyState } from '@/components/layout/EmptyState';
import { Button } from '@/components/ui/button';

export interface ProtectedRouteProps {
  requiredPermissions?: readonly Permission[];
  requiredRoles?: readonly UserRole[];
  redirectTo?: string;
  children?: React.ReactNode;
}

export function ProtectedRoute({
  requiredPermissions,
  requiredRoles,
  redirectTo = '/login',
  children
}: ProtectedRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, canAny } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />;
  }

  if (requiredRoles && requiredRoles.length > 0) {
    if (!user || !requiredRoles.includes(user.role as UserRole)) {
      return (
        <div className="py-12 flex justify-center">
          <EmptyState
            icon={<ShieldAlert className="h-8 w-8 text-danger" />}
            title="Access Restricted"
            description="Your user role does not have authorization to access this workspace."
            action={
              <Button
                onClick={() =>
                  navigate('/clinic/dashboard', {
                    replace: true
                  })
                }
              >
                Return to Authorized Dashboard
              </Button>
            }
          />
        </div>
      );
    }
  }

  if (requiredPermissions && requiredPermissions.length > 0 && !canAny(requiredPermissions)) {
    return (
      <div className="py-12 flex justify-center">
        <EmptyState
          icon={<ShieldAlert className="h-8 w-8 text-danger" />}
          title="Permission Restricted"
          description="Your account does not possess the specific permissions required for this module."
          action={
            <Button onClick={() => navigate('/clinic/dashboard', { replace: true })}>
              Return to Dashboard
            </Button>
          }
        />
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
}
