# Clinic OS

Clinic OS is a standalone, fully functional Clinic Management Software for one clinic organization with optional multiple branches. Built with React and JavaScript, it includes a responsive clinic dashboard, Node/Express API, MongoDB database, validation, and the Oxford Blue / Ice Blue design system.

## Architecture

Clinic OS is a unified single-tenant application with one frontend, one backend, and one logical MongoDB database. Optional experimental platform administration is available at /login when explicitly enabled. Clinic Owner/Admin remains the highest role inside each clinic. Subscription billing is not implemented.

## Run locally

1. Copy `.env.example` to `.env` and replace the development secrets.
2. Set `INSTALLATION_TOKEN` in `.env` for first-time clinic setup.
3. Run `docker compose up -d`.
4. Run `npm install` and `npm run dev`.
5. Open `http://localhost:5173` and use `/login` to access the clinic workspace.

## First-Time Setup

The initial clinic setup endpoint (`POST /api/v1/auth/register-clinic`) requires an `x-installation-token` header. After the first Clinic Owner account is created, setup is automatically disabled. Use the `INSTALLATION_TOKEN` environment variable to configure the token.

## User Roles

- Clinic Owner
- Clinic Admin
- Clinic Manager
- Doctor
- Receptionist
- Nurse
- Pharmacist
- Accountant
- HR Manager
- Employee
- Patient

## Strict Exclusions

- ZERO SaaS Subscriptions / Plans / Billing
- ZERO Laboratory Management
- ZERO IPD, Hospital Bed Management, ICU, or Operation Theatre

## Optional platform administration (preview)

Set PLATFORM_ENABLED=true, PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD_HASH (bcrypt hash of a strong unique password) in the backend environment. Never commit the real hash or credentials. Generate the hash locally using bcryptjs with cost 12; configure it as a quoted environment value. Restart backend and open `/login`. A MongoDB replica set is required. Create clinic, owner and main branch in a transaction; each new workspace has its own ObjectId tenant and branch identifiers. Owner uses `/login` and a globally distinct email. Platform credentials and sessions are separate from clinic login, and no patient information is exposed in the platform directory. Suspension denies protected requests and login while platform mode is enabled. Do not enable in production before reviewing legacy tenant mappings, running cross-tenant isolation tests across all modules and validating clinic creation and suspension. Existing data is not migrated or reset. No subscription billing or clinic impersonation is provided.

### Subscriptions and unified sign-in

Both platform administrators and clinic staff sign in at `/login`; the server validates credentials and routes to `/super-admin/dashboard` or `/clinic/dashboard`. Reserve the platform email exclusively for platform administration. Platform sessions are held in memory, so a page reload requires signing in again. Plans are configurable by price and validity in days. Renewals are manually recorded, not online charges. Unassigned clinics retain access; assigned expired subscriptions block login and protected API access. Existing expiry is extended rather than discarded on early renewal. Owner login IDs can be listed and passwords reset after platform password confirmation; previous passwords are never retrievable. Existing clinic records are not migrated.
