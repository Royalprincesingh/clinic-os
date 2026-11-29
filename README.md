# Clinic OS

Clinic OS is a standalone, fully functional Clinic Management Software for one clinic organization with optional multiple branches. Built with React and JavaScript, it includes a responsive clinic dashboard, Node/Express API, MongoDB database, validation, and the Oxford Blue / Ice Blue design system.

## Architecture

Clinic OS is a unified single-tenant application with one frontend, one backend, and one logical MongoDB database. There is no Super Admin, no platform administration layer, and no SaaS subscription model. The Clinic Owner/Admin is the highest administrative role.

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

- ZERO Super Admin / Platform Administration
- ZERO SaaS Subscriptions / Plans / Billing
- ZERO Laboratory Management
- ZERO IPD, Hospital Bed Management, ICU, or Operation Theatre
