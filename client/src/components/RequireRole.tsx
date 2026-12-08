import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '@/stores/auth';
import type { UserRole } from '@/lib/types';
import { PlaceholderPage } from '@/pages/Placeholder';

/** Protects a route: sends signed-out users to sign in, and blocks the wrong role. */
export function RequireRole({ roles, children }: { roles?: UserRole[]; children: ReactNode }) {
  const user = useAuth((s) => s.user);
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && user.role !== 'admin' && !roles.includes(user.role)) {
    return <PlaceholderPage title="No access" description="Your account can't open this page. Sign in with a different account to continue." />;
  }
  return <>{children}</>;
}
