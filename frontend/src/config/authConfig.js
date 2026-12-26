/**
 * Centralized authentication and API configuration for GrowthPilot AI.
 *
 * Security notes:
 * - Only public OAuth configuration (Google Client ID) belongs in the frontend.
 * - Never place GOOGLE_CLIENT_SECRET or private signing keys in Vite env vars.
 * - Do not hardcode real client IDs in source control.
 */

const PLACEHOLDER_CLIENT_ID = 'your_google_oauth_client_id';

const rawGoogleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
const rawApiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').trim();
const rawCheckSession = import.meta.env.VITE_CHECK_SESSION_ON_LOAD;

export const isGoogleOAuthConfigured =
  Boolean(rawGoogleClientId) &&
  rawGoogleClientId !== PLACEHOLDER_CLIENT_ID &&
  !rawGoogleClientId.startsWith('your_');

export const authConfig = {
  googleClientId: isGoogleOAuthConfigured ? rawGoogleClientId : '',
  apiBaseUrl: rawApiBaseUrl.replace(/\/+$/, ''),
  checkSessionOnLoad: rawCheckSession !== 'false',
  requestTimeoutMs: 12000,

  /**
   * Confirmed FastAPI authentication endpoints (see documentation/auth-api-contract.md).
   * All endpoints use HttpOnly, SameSite cookies managed by the backend.
   */
  endpoints: {
    register: '/auth/register',
    googleAuth: '/auth/google',
    emailLogin: '/auth/login',
    currentUser: '/auth/me',
    logout: '/auth/logout',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/reset-password',
  },

  /**
   * Official Google Identity Services JavaScript library URL.
   */
  googleGsiScriptUrl: 'https://accounts.google.com/gsi/client',
};

/**
 * Standardized authentication state constants used across the app.
 */
export const AUTH_STATUS = Object.freeze({
  INITIALIZING: 'initializing',
  UNAUTHENTICATED: 'unauthenticated',
  AUTHENTICATING: 'authenticating',
  AUTHENTICATED: 'authenticated',
});

/**
 * Standardized error codes for safe, user-facing messaging.
 */
export const AUTH_ERROR_CODES = Object.freeze({
  UNAUTHORIZED_ACCOUNT: 'unauthorized_account',
  INVALID_CREDENTIALS: 'invalid_credentials',
  INVALID_GOOGLE_CREDENTIAL: 'invalid_google_credential',
  SESSION_EXPIRED: 'session_expired',
  BACKEND_UNAVAILABLE: 'backend_unavailable',
  NETWORK_ERROR: 'network_error',
  OAUTH_NOT_CONFIGURED: 'oauth_not_configured',
  OAUTH_SCRIPT_FAILED: 'oauth_script_failed',
  VALIDATION_ERROR: 'validation_error',
  UNKNOWN: 'unknown',
});
