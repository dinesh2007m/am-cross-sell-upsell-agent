import apiClient, { createAuthError, normalizeAuthError } from './apiClient';
import { authConfig, AUTH_ERROR_CODES } from '../config/authConfig';

/**
 * Dedicated authentication service for GrowthPilot AI.
 *
 * Design principles:
 * - Google OAuth and email/password authentication are kept strictly separate.
 * - Credentials and ID tokens are passed straight to the FastAPI backend over
 *   HTTPS (in production) and are NEVER logged or written to localStorage.
 * - Backend verification is authoritative; the frontend never trusts decoded
 *   Google ID tokens or grants access on its own.
 */

/**
 * Validates and extracts a sanitized user profile from the backend response.
 * Proposed backend response shape:
 * {
 *   "authenticated": true,
 *   "user": {
 *     "id": "...",
 *     "email": "am@company.com",
 *     "name": "Account Manager Name",
 *     "role": "account_manager",
 *     "avatar_url": "https://...",
 *     "auth_provider": "google" | "password"
 *   }
 * }
 */
function extractVerifiedUser(data) {
  if (!data || typeof data !== 'object') {
    return null;
  }

  const candidate = data.user && typeof data.user === 'object' ? data.user : data;

  if (!candidate.email || typeof candidate.email !== 'string') {
    return null;
  }

  return {
    id: candidate.id || candidate.user_id || null,
    email: candidate.email,
    name: candidate.name || candidate.full_name || candidate.email.split('@')[0],
    role: candidate.role || 'account_manager',
    avatarUrl: candidate.avatar_url || candidate.avatarUrl || null,
    authProvider: candidate.auth_provider || candidate.authProvider || null,
  };
}

/**
 * Sends a Google Identity Services ID token to the FastAPI backend for
 * cryptographic verification, AM allowlist check, and HttpOnly session creation.
 *
 * Proposed endpoint: POST /auth/google
 * Proposed body:     { "credential": "<Google ID token>" }
 *
 * @param {string} googleIdToken - Short-lived JWT returned by Google Identity Services.
 */
export async function loginWithGoogle(googleIdToken) {
  if (!googleIdToken || typeof googleIdToken !== 'string') {
    throw createAuthError(
      AUTH_ERROR_CODES.INVALID_GOOGLE_CREDENTIAL,
      'Google did not return a valid sign-in credential. Please try again.',
    );
  }

  try {
    const response = await apiClient.post(authConfig.endpoints.googleAuth, {
      credential: googleIdToken,
    });

    const user = extractVerifiedUser(response.data);
    if (!user) {
      throw createAuthError(
        AUTH_ERROR_CODES.INVALID_GOOGLE_CREDENTIAL,
        'Authentication could not be confirmed by the server. Please try again.',
      );
    }

    return user;
  } catch (error) {
    throw normalizeAuthError(error, 'google');
  }
}

/**
 * Submits email/password credentials to the FastAPI backend.
 * Separate from Google OAuth logic. Endpoint & schema pending backend confirmation.
 *
 * Proposed endpoint: POST /auth/login
 * Proposed body:     { "email": "...", "password": "...", "remember_me": boolean }
 *
 * @param {{ email: string, password: string, rememberMe?: boolean }} credentials
 */
export async function loginWithEmail({ email, password, rememberMe = false }) {
  const normalizedEmail = (email || '').trim().toLowerCase();

  if (!normalizedEmail || !password) {
    throw createAuthError(
      AUTH_ERROR_CODES.VALIDATION_ERROR,
      'Please enter both your email address and password.',
    );
  }

  try {
    const response = await apiClient.post(authConfig.endpoints.emailLogin, {
      email: normalizedEmail,
      password,
      remember_me: Boolean(rememberMe),
    });

    const user = extractVerifiedUser(response.data);
    if (!user) {
      throw createAuthError(
        AUTH_ERROR_CODES.INVALID_CREDENTIALS,
        'Authentication could not be confirmed by the server. Please try again.',
      );
    }

    return user;
  } catch (error) {
    throw normalizeAuthError(error, 'email');
  }
}

/**
 * Fetches the currently authenticated Account Manager profile from the backend
 * using the active HttpOnly session cookie.
 *
 * Proposed endpoint: GET /auth/me
 */
export async function getCurrentUser() {
  try {
    const response = await apiClient.get(authConfig.endpoints.currentUser);
    return extractVerifiedUser(response.data);
  } catch (error) {
    throw normalizeAuthError(error, 'session');
  }
}

/**
 * Requests the FastAPI backend to revoke the active session and clear the
 * HttpOnly session cookie.
 *
 * Proposed endpoint: POST /auth/logout
 */
export async function logoutSession() {
  try {
    await apiClient.post(authConfig.endpoints.logout);
  } catch (error) {
    throw normalizeAuthError(error, 'session');
  }
}

/**
 * Registers a new user account via FastAPI (POST /auth/register).
 * Backend hashes the password with scrypt and sets an HttpOnly session cookie.
 */
export async function registerWithEmail({ name, email, password }) {
  const normalizedName = (name || '').trim();
  const normalizedEmail = (email || '').trim().toLowerCase();

  if (!normalizedName || normalizedName.length < 2) {
    throw createAuthError(
      AUTH_ERROR_CODES.VALIDATION_ERROR,
      'Please enter your full name (at least 2 characters).',
    );
  }
  if (!normalizedEmail || !password || password.length < 8) {
    throw createAuthError(
      AUTH_ERROR_CODES.VALIDATION_ERROR,
      'Please provide a valid email address and a password of at least 8 characters.',
    );
  }

  try {
    const response = await apiClient.post(authConfig.endpoints.register, {
      name: normalizedName,
      email: normalizedEmail,
      password,
    });

    const user = extractVerifiedUser(response.data);
    if (!user) {
      throw createAuthError(
        AUTH_ERROR_CODES.UNKNOWN,
        'Account creation could not be confirmed by the server. Please try again.',
      );
    }
    return user;
  } catch (error) {
    throw normalizeAuthError(error, 'email');
  }
}

/**
 * Submits a password reset request to the backend (POST /auth/forgot-password).
 */
export async function requestPasswordReset(email) {
  const normalizedEmail = (email || '').trim().toLowerCase();

  if (!normalizedEmail) {
    throw createAuthError(
      AUTH_ERROR_CODES.VALIDATION_ERROR,
      'Please enter your work email address to request a password reset.',
    );
  }

  try {
    const response = await apiClient.post(authConfig.endpoints.forgotPassword, {
      email: normalizedEmail,
    });
    return response.data;
  } catch (error) {
    throw normalizeAuthError(error, 'general');
  }
}

/**
 * Completes a password reset using the single-use token emailed via Resend.
 * Endpoint: POST /auth/reset-password
 */
export async function confirmPasswordReset({ token, newPassword }) {
  if (!token || typeof token !== 'string') {
    throw createAuthError(
      AUTH_ERROR_CODES.VALIDATION_ERROR,
      'The password reset link is missing a valid token.',
    );
  }
  if (!newPassword || newPassword.length < 8) {
    throw createAuthError(
      AUTH_ERROR_CODES.VALIDATION_ERROR,
      'Your new password must be at least 8 characters long.',
    );
  }

  try {
    const response = await apiClient.post(authConfig.endpoints.resetPassword, {
      token,
      new_password: newPassword,
    });
    return response.data;
  } catch (error) {
    throw normalizeAuthError(error, 'general');
  }
}
