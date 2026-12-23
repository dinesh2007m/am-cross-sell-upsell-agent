# Google OAuth 2.0 Setup & Backend Contract — GrowthPilot AI

This guide covers setting up Google Identity Services (GIS) in Google Cloud Console and documents the proposed FastAPI authentication contract for **GrowthPilot AI**.

> **Status:** Frontend integration is ready. Real end-to-end Google sign-in is **pending** Google Cloud Client ID configuration and FastAPI backend endpoint implementation.

---

## Part 1: Google Cloud Console Setup

1. **Open Google Cloud Console**
   - Sign in at [Google Cloud Console](https://console.cloud.google.com/).

2. **Create or select a project**
   - Use the project selector at the top bar to create a new project (for example, `growthpilot-ai-dev`) or select your existing project.

3. **Configure the OAuth consent screen / Google Auth Platform**
   - Navigate to **Google Auth Platform → Overview** (or **APIs & Services → OAuth consent screen**).
   - Click **Get Started**.

4. **Configure application branding and authorized audience**
   - **App name:** `GrowthPilot AI`
   - **User support email:** Your team/project support email.
   - **Audience:**
     - Choose **Internal** if all Account Managers belong to your Google Workspace organization (recommended for enterprise deployments).
     - Choose **External** while testing with individual Google accounts; keep the app in **Testing** mode and add approved test emails under **Test users**.
   - **Developer contact information:** Your engineering contact email.
   - **Scopes:** Only request standard OpenID Connect identity scopes: `openid`, `email`, `profile`.

5. **Create an OAuth 2.0 Web application client**
   - Go to **Google Auth Platform → Clients → Create Client** (or **APIs & Services → Credentials → Create Credentials → OAuth client ID**).
   - **Application type:** `Web application`
   - **Name:** `GrowthPilot AI Web Client (Dev)` (create a separate client for production).

6. **Configure Authorized JavaScript Origins**
   - **Local development:**
     - `http://localhost:5173`
     - `http://127.0.0.1:5173` (optional, if you access Vite via loopback IP)
   - **Production:**
     - Add your real HTTPS frontend origin once deployed (do **not** use `http://` or wildcard origins in production).

7. **Authorized Redirect URIs**
   - **Not required** for the popup-based Google Identity Services ID token flow (`ux_mode: "popup"`), which delivers the ID token directly to the frontend callback.
   - **Required only** if your team later switches to a server-side authorization-code redirect flow (`ux_mode: "redirect"`). If so, add the exact backend callback URL configured for each environment.

8. **Copy the Client ID into the frontend environment file**
   - Copy `frontend/.env.example` to `frontend/.env.local`.
   - Set:
     ```env
     VITE_GOOGLE_CLIENT_ID=<your-web-client-id>.apps.googleusercontent.com
     VITE_API_URL=http://localhost:8000
     ```
   - Never commit `frontend/.env.local` (already ignored by `.gitignore`).
   - Restart the Vite dev server after changing `.env.local`.

9. **Share configuration securely with the backend developer**
   - Share the **Client ID** (needed to verify the `aud` claim on every ID token).
   - If the backend uses an authorization code flow, store the **Client Secret** strictly on the backend (e.g., secret manager or backend `.env`). **Never** place the Client Secret in `frontend/`.

10. **Test the end-to-end login flow**
    - Confirm the FastAPI backend is running on `VITE_API_URL` with CORS allowing `http://localhost:5173` and `allow_credentials=True`.
    - Test with an authorized AM Google account (must succeed and redirect to `/dashboard`).
    - Test with an unauthorized Google account (must return `403` and stay on `/login`).
    - Test refresh on `/dashboard` (must persist session via `HttpOnly` cookie and `GET /auth/me`).
    - Test **Sign Out** (must clear cookie and return to `/login`).

---

## Part 2: Development vs. Production Checklist

| Setting | Development | Production |
| --- | --- | --- |
| Frontend Origin | `http://localhost:5173` | Your deployed HTTPS frontend origin |
| Backend API URL | `http://localhost:8000` | Your deployed HTTPS API origin |
| Cookie `HttpOnly` | `true` | `true` |
| Cookie `Secure` | `false` (only on localhost HTTP) | `true` (mandatory over HTTPS) |
| Cookie `SameSite` | `Lax` | `Lax` (same-site) or `None` + `Secure` (cross-site) |
| CORS `allow_origins` | `["http://localhost:5173"]` | Explicit production frontend origin(s) only |
| CORS `allow_credentials` | `true` | `true` |
| OAuth Client | Separate Dev client | Separate Production client |

---

## Part 3: Proposed FastAPI Backend API Contract

All endpoints below are **proposed** and must be confirmed by the backend owner (Sabari).

### 1. Google OAuth Verification — `POST /auth/google`

**Request body:**
```json
{
  "credential": "<Google Identity Services ID token JWT>"
}
```

**Mandatory backend verification steps:**
1. Verify the JWT signature against Google's public keys (e.g., `google.oauth2.id_token.verify_oauth2_token`).
2. Verify `iss` is `https://accounts.google.com` or `accounts.google.com`.
3. Verify `aud` matches the configured Google Client ID.
4. Verify the token is not expired (`exp`).
5. Verify `email_verified` is `true`.
6. Check the user's email against the approved Account Manager allowlist / database role table.
7. Create a server-side session (or signed HttpOnly session cookie) with `HttpOnly`, `Secure`, and appropriate `SameSite`.

**Success response (`200 OK`):**
```json
{
  "authenticated": true,
  "user": {
    "id": "am_001",
    "email": "am@company.com",
    "name": "Account Manager Name",
    "role": "account_manager",
    "avatar_url": "https://lh3.googleusercontent.com/...",
    "auth_provider": "google"
  }
}
```

**Error responses:**
- `401 Unauthorized` — Invalid, expired, or unverified Google ID token.
- `403 Forbidden` — Valid Google identity, but account is not an authorized Account Manager.
- `503 Service Unavailable` — Auth service temporarily unavailable.

### 2. Email & Password Login — `POST /auth/login`

**Request body:**
```json
{
  "email": "am@company.com",
  "password": "<plaintext password sent over TLS>",
  "remember_me": false
}
```

- Passwords must be verified against salted password hashes (e.g., Argon2id or bcrypt).
- Return the same `200 OK` user payload and set the `HttpOnly` session cookie.
- Return `401 Unauthorized` for invalid credentials and `403 Forbidden` for unauthorized/disabled accounts.

### 3. Session Restoration — `GET /auth/me`

- Reads the `HttpOnly` session cookie.
- Returns `200 OK` with `{ "authenticated": true, "user": { ... } }` or `401 Unauthorized` if no valid session exists.

### 4. Sign Out — `POST /auth/logout`

- Invalidates the server-side session (if stateful) and clears the `HttpOnly` session cookie.
- Returns `200 OK` or `204 No Content`.

### 5. Password Reset Request — `POST /auth/forgot-password`

**Request body:**
```json
{
  "email": "am@company.com"
}
```

- Always return a generic `200 OK` response to prevent user enumeration.
