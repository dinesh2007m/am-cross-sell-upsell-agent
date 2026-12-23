import { Loader2 } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AmbientBackground, GlassPanel } from './glass';

/**
 * Route guard that allows access only after the FastAPI backend has confirmed
 * an authenticated session. Never relies on client-only flags or localStorage.
 */
export function ProtectedRoute({ children }) {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="relative flex min-h-screen items-center justify-center px-4">
        <AmbientBackground showParticles={false} parallax={false} />
        <GlassPanel padding="px-8 py-6" className="relative z-10">
          <div className="flex items-center gap-3 text-slate-700 dark:text-slate-200">
            <Loader2 className="h-5 w-5 animate-spin text-blue-500 dark:text-cyan-400" aria-hidden="true" />
            <p className="text-sm font-medium">Verifying your session…</p>
          </div>
        </GlassPanel>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
