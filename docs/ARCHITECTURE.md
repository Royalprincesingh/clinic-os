# Clinic OS Architecture

## Overview

Clinic OS is a standalone, fully functional Clinic Management Software for one clinic organization with optional multiple branches. It is a unified single-tenant application with:

- **One frontend** (React + Vite, served at `http://localhost:5173`)
- **One backend** (Node.js + Express, served at `http://localhost:4000`)
- **One logical MongoDB database**

There is no Super Admin, no platform administration layer, and no SaaS subscription model.

## Directory Structure

```
clinic/
  frontend/          # Unified clinic frontend (React + Vite)
    src/
      auth/          # Authentication pages (login, patient login, forgot password, etc.)
      components/    # Reusable UI components
      layouts/       # Layout components (ClinicLayout, PatientPortalLayout)
      pages/         # Clinic workspace pages
      modules/       # Module-specific pages
      patient-portal/# Patient-facing portal
      routes/        # Route definitions
      hooks/         # Custom React hooks
      services/      # API service clients
      utils/         # Utility functions
      styles/        # CSS and design tokens
    package.json

  backend/           # Unified backend API (Node.js + Express)
    src/
      config/        # Configuration (env, database, redis, socket)
      controllers/   # Route controllers
      jobs/          # Background job workers
      middleware/    # Auth, authorization, tenant context, error handling
      models/        # Mongoose models (re-exports from modules)
      modules/       # Feature modules (auth, users, patients, appointments, etc.)
      routes/        # API route mounting
      scripts/       # Seed and bootstrap scripts
      sockets/       # Socket.IO configuration
      services/      # Business logic services
      shared/        # Shared utilities (audit, errors, logging, etc.)
      validators/    # Request validation
      tests/         # Automated tests
    package.json

  shared/            # Shared code between frontend and backend
  docs/              # Documentation
  scripts/           # Utility scripts
  tests/             # Test configuration
  .env.example       # Environment configuration template
  docker-compose.yml # Docker services (MongoDB, Redis)
  package.json       # Root workspace configuration
  README.md          # Project documentation
```

## Authentication & Authorization

### User Roles

| Role | Description |
|------|-------------|
| Clinic Owner | Highest administrative role, full clinic control across all branches |
| Clinic Admin | Branch-scoped operations and staff management |
| Clinic Manager | Operational management |
| Doctor | Clinical consultations, prescriptions, vitals |
| Receptionist | Front desk, appointments, patient check-in |
| Nurse | Vitals, patient triage, OPD queue |
| Pharmacist | Pharmacy POS, inventory, dispensing |
| Accountant | Billing, payments, expenses, payroll |
| HR Manager | Employee management, attendance, leaves |
| Employee | General staff access |
| Patient | Patient portal self-service |

### Login Routes

- `/login` — Single staff login for all clinic staff
- `/patient/login` — Patient portal login
- No Super Admin login exists

### Role-Based Redirection

After login, users are redirected to their authorized workspace:

| Role | Route |
|------|-------|
| Clinic Owner | `/clinic/dashboard` |
| Doctor | `/clinic/consultation` |
| Receptionist | `/clinic/appointments` |
| Nurse | `/clinic/opd` |
| Pharmacist | `/clinic/pharmacy/pos` |
| Accountant | `/clinic/accounts` |
| HR Manager | `/clinic/payroll` |
| Employee | `/clinic/employees` |

## Security

- No Super Admin role exists
- No platform-level roles exist
- Clinic context is derived from the authenticated user's JWT token, not from headers
- Header spoofing protection applies to all roles
- Clinic active status check applies to all roles
- The last active Clinic Owner account is protected from deletion, demotion, or deactivation
- Role-based access control is enforced on both frontend and backend

## First-Time Setup

The initial clinic setup is protected by an installation token:

1. Set `INSTALLATION_TOKEN` in `.env`
2. Call `POST /api/v1/auth/register-clinic` with `x-installation-token` header
3. After the first Clinic Owner account is created, setup is automatically disabled

## Exclusions

- ZERO Super Admin / Platform Administration
- ZERO SaaS Subscriptions / Plans / Billing
- ZERO Laboratory Management
- ZERO IPD, Hospital Bed Management, ICU, or Operation Theatre