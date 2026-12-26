import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authConfig, AUTH_ERROR_CODES, AUTH_STATUS } from '../config/authConfig';
import { setSessionExpiredHandler } from '../services/apiClient';
import * as authService from '../services/authService';

const AuthContext = createContext(null);

/**
 * Authoritative client-side mirror of the backend-verified AM session.
 *
 * Security invariants:
 * - No session tokens, passwords, or Google ID tokens are stored in browser
 *   state or web storage.
 * - `user` is populated ONLY after the FastAPI backend confirms authentication.
 */
export function AuthProvider({ children }) {
  const [status, setStatus] = useState(
    authConfig.checkSessionOnLoad ? AUTH_STATUS.INITIALIZING : AUTH_STATUS.UNAUTHENTICATED,
  );
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const hasCheckedSessionRef = useRef(false);

  const clearFeedback = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  const handleSessionExpired = useCallback(() => {
    setUser(null);
    setStatus(AUTH_STATUS.UNAUTHENTICATED);
    setNotice(null);
    setError({
      code: AUTH_ERROR_CODES.SESSION_EXPIRED,
      message: 'Your session has expired. Please sign in again.',
    });
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(handleSessionExpired);
    return () => setSessionExpiredHandler(null);
  }, [handleSessionExpired]);

  const checkSession = useCallback(async () => {
    setStatus(AUTH_STATUS.INITIALIZING);
    try {
      const verifiedUser = await authService.getCurrentUser();
      if (verifiedUser) {
        setUser(verifiedUser);
        setStatus(AUTH_STATUS.AUTHENTICATED);
        setError(null);
      } else {
        setUser(null);
        setStatus(AUTH_STATUS.UNAUTHENTICATED);
      }
    } catch {
      // On initial load, stay unauthenticated without exposing scary errors
      // (the backend may not be running yet or no session cookie exists).
      setUser(null);
      setStatus(AUTH_STATUS.UNAUTHENTICATED);
    }
  }, []);

  useEffect(() => {
    if (!authConfig.checkSessionOnLoad || hasCheckedSessionRef.current) {
      return;
    }
    hasCheckedSessionRef.current = true;
    checkSession();
  }, [checkSession]);

  const signInWithGoogle = useCallback(async (googleIdToken) => {
    setError(null);
    setNotice(null);
    setStatus(AUTH_STATUS.AUTHENTICATING);

    try {
      const verifiedUser = await authService.loginWithGoogle(googleIdToken);
      setUser(verifiedUser);
      setStatus(AUTH_STATUS.AUTHENTICATED);
      setNotice({ type: 'success', message: 'Signed in successfully. Redirecting to your workspace…' });
      return { ok: true, user: verifiedUser };
    } catch (err) {
      setUser(null);
      setStatus(AUTH_STATUS.UNAUTHENTICATED);
      setError({
        code: err.code || AUTH_ERROR_CODES.UNKNOWN,
        message: err.message || 'Unable to complete Google sign-in. Please try again.',
      });
      return { ok: false, error: err };
    }
  }, []);

  const signInWithEmail = useCallback(async ({ email, password, rememberMe }) => {
    setError(null);
    setNotice(null);
    setStatus(AUTH_STATUS.AUTHENTICATING);

    try {
      const verifiedUser = await authService.loginWithEmail({ email, password, rememberMe });
      setUser(verifiedUser);
      setStatus(AUTH_STATUS.AUTHENTICATED);
      setNotice({ type: 'success', message: 'Signed in successfully. Redirecting to your workspace…' });
      return { ok: true, user: verifiedUser };
    } catch (err) {
      setUser(null);
      setStatus(AUTH_STATUS.UNAUTHENTICATED);
      setError({
        code: err.code || AUTH_ERROR_CODES.UNKNOWN,
        message: err.message || 'Unable to sign in. Please try again.',
      });
      return { ok: false, error: err };
    }
  }, []);

  const registerWithEmail = useCallback(async ({ name, email, password }) => {
    setError(null);
    setNotice(null);
    setStatus(AUTH_STATUS.AUTHENTICATING);

    try {
      const verifiedUser = await authService.registerWithEmail({ name, email, password });
      setUser(verifiedUser);
      setStatus(AUTH_STATUS.AUTHENTICATED);
      setNotice({ type: 'success', message: 'Account created successfully. Redirecting to your workspace…' });
      return { ok: true, user: verifiedUser };
    } catch (err) {
      setUser(null);
      setStatus(AUTH_STATUS.UNAUTHENTICATED);
      setError({
        code: err.code || AUTH_ERROR_CODES.UNKNOWN,
        message: err.message || 'Unable to create your account. Please try again.',
      });
      return { ok: false, error: err };
    }
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    let backendWarning = null;

    try {
      await authService.logoutSession();
    } catch {
      backendWarning = 'You have been signed out locally, but the server session could not be revoked automatically.';
    }

    // Revoke Google One Tap auto-select if GIS is loaded
    if (window.google?.accounts?.id?.disableAutoSelect) {
      window.google.accounts.id.disableAutoSelect();
    }

    setUser(null);
    setStatus(AUTH_STATUS.UNAUTHENTICATED);
    setNotice({
      type: backendWarning ? 'warning' : 'info',
      message: backendWarning || 'You have been signed out safely.',
    });
  }, []);

  const setAuthError = useCallback((code, message) => {
    setNotice(null);
    setError({ code, message });
  }, []);

  const setAuthNotice = useCallback((type, message) => {
    setError(null);
    setNotice({ type, message });
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      error,
      notice,
      isInitializing: status === AUTH_STATUS.INITIALIZING,
      isAuthenticating: status === AUTH_STATUS.AUTHENTICATING,
      isAuthenticated: status === AUTH_STATUS.AUTHENTICATED && Boolean(user),
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      logout,
      checkSession,
      clearFeedback,
      setAuthError,
      setAuthNotice,
    }),
    [
      status,
      user,
      error,
      notice,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      logout,
      checkSession,
      clearFeedback,
      setAuthError,
      setAuthNotice,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
