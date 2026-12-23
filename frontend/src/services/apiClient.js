import axios from 'axios';
import { authConfig, AUTH_ERROR_CODES } from '../config/authConfig';

/**
 * Shared Axios instance configured for cookie-based backend sessions.
 *
 * - `withCredentials: true` ensures HttpOnly session cookies are sent and
 *   accepted across the configured FastAPI origin (requires matching CORS
 *   `allow_credentials=True` and explicit origin on the backend).
 * - Never attaches session tokens from localStorage.
 */
const apiClient = axios.create({
  baseURL: authConfig.apiBaseUrl,
  withCredentials: true,
  timeout: authConfig.requestTimeoutMs,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

/**
 * Optional handler invoked when an authenticated session expires (HTTP 401 on
 * non-login endpoints). Registered by AuthProvider.
 */
let onSessionExpiredHandler = null;

export function setSessionExpiredHandler(handler) {
  onSessionExpiredHandler = typeof handler === 'function' ? handler : null;
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error?.config?.url || '';
    const status = error?.response?.status;
    const isAuthEntryEndpoint =
      requestUrl.includes(authConfig.endpoints.googleAuth) ||
      requestUrl.includes(authConfig.endpoints.emailLogin) ||
      requestUrl.includes(authConfig.endpoints.currentUser) ||
      requestUrl.includes(authConfig.endpoints.forgotPassword);

    if (status === 401 && !isAuthEntryEndpoint && onSessionExpiredHandler) {
      onSessionExpiredHandler();
    }

    return Promise.reject(error);
  },
);

/**
 * Converts an Axios/network error into a safe, normalized AuthError object.
 * Never exposes stack traces, raw tokens, or sensitive backend details.
 */
export function normalizeAuthError(error, context = 'general') {
  if (error?.isAuthError) {
    return error;
  }

  // Request never reached the server (CORS block, offline, connection refused, timeout)
  if (!error?.response) {
    const isTimeout = error?.code === 'ECONNABORTED';
    return createAuthError(
      AUTH_ERROR_CODES.NETWORK_ERROR,
      isTimeout
        ? 'The authentication request timed out. Please check your connection and try again.'
        : 'Unable to reach the GrowthPilot AI server. Please verify your connection or ensure the backend service is running.',
    );
  }

  const { status } = error.response;

  if (status === 403) {
    return createAuthError(
      AUTH_ERROR_CODES.UNAUTHORIZED_ACCOUNT,
      'Your account is not authorized to access GrowthPilot AI. Only approved Account Managers may sign in.',
    );
  }

  if (status === 401) {
    if (context === 'google') {
      return createAuthError(
        AUTH_ERROR_CODES.INVALID_GOOGLE_CREDENTIAL,
        'Your Google sign-in credential could not be verified. Please try signing in again.',
      );
    }
    if (context === 'session') {
      return createAuthError(
        AUTH_ERROR_CODES.SESSION_EXPIRED,
        'Your session has expired. Please sign in again.',
      );
    }
    return createAuthError(
      AUTH_ERROR_CODES.INVALID_CREDENTIALS,
      'Invalid email address or password. Please try again.',
    );
  }

  if (status === 404) {
    return createAuthError(
      AUTH_ERROR_CODES.BACKEND_UNAVAILABLE,
      'The authentication endpoint is not yet available on the backend service. Please confirm the API route with the backend team.',
    );
  }

  if (status === 429) {
    return createAuthError(
      AUTH_ERROR_CODES.BACKEND_UNAVAILABLE,
      'Too many sign-in attempts. Please wait a moment and try again.',
    );
  }

  if (status >= 500) {
    return createAuthError(
      AUTH_ERROR_CODES.BACKEND_UNAVAILABLE,
      'The authentication service is temporarily unavailable. Please try again shortly.',
    );
  }

  return createAuthError(
    AUTH_ERROR_CODES.UNKNOWN,
    'Unable to complete sign-in. Please try again.',
  );
}

export function createAuthError(code, message) {
  const err = new Error(message);
  err.code = code;
  err.isAuthError = true;
  return err;
}

export default apiClient;
