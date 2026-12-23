# Frontend

## Purpose

Contains the user interface for **GrowthPilot AI – Intelligent Sales Opportunity Platform**, enabling Account Managers to review, inspect, and act on cross-sell and upsell opportunities.

## Responsible Team Member

- **Dinesh** – Frontend and UI Design

## Planned Work

- **`src/`** – React and Tailwind CSS application code for the three core screens:
  1. **Opportunity Queue** – Prioritised list of suggested cross-sell and upsell opportunities with type, priority, and review status.
  2. **Account Details** – Account profile, product entitlements, usage telemetry, product gaps, and plain-language recommendation reasons.
  3. **Outreach Draft Preview** – Editable email draft with **Approve**, **Edit**, and **Discard** controls.
- **`public/`** – Static assets and public web resources.

## Current Status

In Progress — Enterprise Login Page with Google Identity Services (GIS) OAuth readiness implemented. End-to-end authentication is pending Google Client ID configuration and FastAPI backend endpoints (`/auth/google`, `/auth/login`, `/auth/me`, `/auth/logout`, `/auth/forgot-password`).

## Local Setup

1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Configure environment variables (never commit `.env.local`):
   ```bash
   cp .env.example .env.local
   ```
   Set `VITE_GOOGLE_CLIENT_ID` (public Web Client ID only — never the client secret) and `VITE_API_URL` (default `http://localhost:8000`).
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

See [google-oauth-setup.md](../documentation/google-oauth-setup.md) for Google Cloud Console setup steps and the proposed FastAPI backend API contract.
