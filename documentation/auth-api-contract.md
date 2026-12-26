# GrowthPilot AI — Authentication API Contracts

All endpoints live under the FastAPI backend (`VITE_API_URL`, default `http://localhost:8000`).
Sessions use an opaque cryptographically random token stored as a SHA-256 hash in SQLite and delivered via an **HttpOnly** cookie (`gp_session`). No tokens are stored in `localStorage`.

---

## Account-Linking Policy
- Users are uniquely identified by normalized lowercase `email`.
- On `POST /auth/google`, the backend cryptographically verifies the Google ID token (`signature`, `iss`, `aud`, `exp`, `email_verified == true`).
- If an account with that email already exists with password login, its `google_sub` is linked and `auth_provider` becomes `"both"`.
- If no account exists (and `ALLOWED_AM_EMAILS` is either empty or includes that email), a new `account_manager` account is created with `auth_provider: "google"`.
- If `ALLOWED_AM_EMAILS` is configured and excludes the email, `403 Forbidden` is returned.

---

## Endpoints

### 1. Health Check — `GET /health`
**Response (`200 OK`):**
```json
{
  "status": "ok",
  "google_oauth_configured": true,
  "resend_configured": false
}
```

### 2. Register — `POST /auth/register`
**Request:**
```json
{
  "name": "Dinesh M",
  "email": "dinesh@company.com",
  "password": "StrongPassword123!"
}
```
- **Password policy:** minimum 8 characters, maximum 128 characters.
- **Success (`201 Created`):** sets `gp_session` HttpOnly cookie, returns `AuthResponse`.
- **Errors:** `409 Conflict` (email already registered), `422 Unprocessable Entity` (invalid input), `403 Forbidden` (not in `ALLOWED_AM_EMAILS`).

### 3. Manual Login — `POST /auth/login`
**Request:**
```json
{
  "email": "dinesh@company.com",
  "password": "StrongPassword123!",
  "remember_me": false
}
```
- **Success (`200 OK`):** sets `gp_session` HttpOnly cookie (`Max-Age` 24h default, 30d when `remember_me: true`), returns `AuthResponse`.
- **Errors:** `401 Unauthorized` (invalid email or password), `403 Forbidden` (account inactive/unauthorized).

### 4. Google OAuth Login — `POST /auth/google`
**Request:**
```json
{
  "credential": "<Google Identity Services ID token JWT>"
}
```
- **Success (`200 OK`):** verifies signature/iss/aud/exp/email_verified, links or creates user, sets `gp_session` HttpOnly cookie, returns `AuthResponse`.
- **Errors:** `401 Unauthorized` (invalid/expired/unverified token), `403 Forbidden` (unauthorized/inactive account), `503 Service Unavailable` (`GOOGLE_CLIENT_ID` not configured).

### 5. Current User — `GET /auth/me`
- Reads `gp_session` HttpOnly cookie.
- **Success (`200 OK`):** returns `AuthResponse`.
- **Errors:** `401 Unauthorized` (missing, invalid, revoked, or expired session).

### 6. Logout — `POST /auth/logout`
- Marks session row `revoked_at` in SQLite and clears `gp_session` cookie.
- **Success (`200 OK`):** `{ "message": "Signed out successfully." }`

### 7. Forgot Password — `POST /auth/forgot-password`
**Request:**
```json
{
  "email": "dinesh@company.com"
}
```
- If `RESEND_API_KEY` or `EMAIL_FROM` is missing on the backend, returns **`503 Service Unavailable`** (never fakes email delivery).
- If email is unregistered or inactive, returns generic **`200 OK`** (prevents user enumeration) without sending mail.
- If email is registered, stores only **SHA-256(token)** with expiry (`RESET_TOKEN_TTL_MINUTES`, default 30) in `password_reset_tokens` and sends the reset link via Resend (`{FRONTEND_URL}/reset-password?token=...`).
- **Success (`200 OK`):**
```json
{
  "message": "If an account exists for that email, a password reset link has been sent."
}
```

### 8. Reset Password — `POST /auth/reset-password`
**Request:**
```json
{
  "token": "<raw reset token from email link>",
  "new_password": "NewStrongPassword456!"
}
```
- Looks up `SHA-256(token)` where `used_at IS NULL` and `expires_at > now`.
- Updates user's salted `scrypt` password hash, marks `used_at = now` (invalidates token immediately), and revokes existing active sessions for security.
- **Success (`200 OK`):** `{ "message": "Password updated successfully. Please sign in with your new password." }`
- **Errors:** `400 Bad Request` (invalid, expired, or already-used token), `422 Unprocessable Entity` (weak/missing password).

---

## Shared `AuthResponse` Schema
```json
{
  "authenticated": true,
  "user": {
    "id": "uuid",
    "email": "dinesh@company.com",
    "name": "Dinesh M",
    "role": "account_manager",
    "avatar_url": null,
    "auth_provider": "password"
  }
}
```
