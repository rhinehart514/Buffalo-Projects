import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: 'student' | 'teacher' | 'mentor' | 'admin';
  redirectTo?: string;
}

const ProtectedRoute = ({
  children,
  redirectTo = '/signin'
}: ProtectedRouteProps) => {
  // Note: requiredRole parameter reserved for future role-based access control
  const { isAuthenticated } = useAuthStore();

  // Check if user is authenticated
  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  // TODO: Implement role-based access control when needed
  // if (requiredRole && userRole !== requiredRole && userRole !== 'admin') {
  //   return <Navigate to="/dashboard" replace />;
  // }

  return <>{children}</>;
};

export default ProtectedRoute;