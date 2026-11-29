# Implementation Status

Last updated: 2026-11-29

## Architecture: Standalone Clinic Management (Single Tenant)

Clinic OS is a unified standalone application with one frontend, one backend, and one logical MongoDB database. There is no Super Admin, no platform administration layer, and no SaaS subscription model. The Clinic Owner/Admin is the highest administrative role.

### Removed
- Super Admin frontend, login, dashboard, sidebar, routes, and authentication endpoints
- Super Admin role, platform administrator roles, platform support executive roles
- Platform-level clinic creation and management, dashboard metrics, settings, announcements
- Super Admin-specific services, middleware, permission checks, environment variables, account seeding
- Subscription plans, payments, invoices, expiry, renewal, trial periods, coupons, upgrades, downgrades
- Subscription feature restrictions (max doctors, employees, branches)
- Subscription notifications, background jobs, payment webhooks, revenue reports
- SaaS platform administration layer

### Preserved
- Patient management, appointments, OPD tokens, nursing and vitals
- Doctor consultation, medical history, digital prescriptions, external medical reports
- Follow-up management, clinic services, billing, patient payments, refunds
- Discounts, pending dues, A5 invoice printing, A5 prescription printing
- Complete pharmacy, medicine stock, batch and expiry management
- Purchases, suppliers, doctor management, employee management
- QR attendance, manual attendance, payroll, doctor compensation
- Accounting, reports, notifications, patient portal
- Online appointment booking, backup and recovery

## Phase 1: Completed Foundation

- npm workspaces with React/Vite clinic web (unified frontend) and Node/Express API (unified backend).
- Responsive clinic application shell and Oxford Blue / Ice Blue visual tokens.
- Secure JWT authentication with bcrypt password hashing, refresh-token rotation, and lockout protection.
- Single staff login system at `/login` with role-based redirection to authorized workspace.
- Patient portal login at `/patient/login`.
- Shared TypeScript packages: `@clinic-os/config`, `@clinic-os/shared-types`, `@clinic-os/permissions`, `@clinic-os/validation`, `@clinic-os/utilities`, `@clinic-os/api-client`, `@clinic-os/ui`.
- MongoDB replica set and Redis services.
- First-time clinic setup with installation token protection.
- Clinic Owner as highest administrative role with protected account.

## Phase 2: Patient Management, Appointments & OPD (COMPLETED & VERIFIED)

- **Patient Directory & Management**:
  - Full CRUD operations, debounced search, gender/blood group/status filters, pagination, and authorized export.
  - 4 summary metrics cards: Total registered, new today, repeat today, active patients.
  - Fast 20–30s patient registration form with real-time duplicate warning (by mobile, name, age) without auto-merging.
  - Atomic UHID sequence generator (`PT-000001`, `PT-000002`) safe under concurrent requests.
  - Detailed patient profile with allergy warnings, quick actions, summary metrics, and 6 tabs (Overview, Personal Information, Visit History, Appointments, Prescriptions, Billing).
- **Doctor Availability Foundation**:
  - Doctor profiles with medical registration number, consultation fees, duration, working hours, break times, and weekly offs.
  - Dynamic slot generator (`GET /api/v1/doctors/:id/slots`) computing 15-minute intervals, excluding breaks, and subtracting booked appointments.
- **Appointment Management**:
  - Multi-view appointments interface (List view, Today only, Doctor-wise schedule filter).
  - Summary cards: Today's appointments, Confirmed, Checked in, Completed, Cancelled, No Show.
  - Appointment booking with live doctor slot picker and collision prevention returning HTTP 409 Conflict.
  - In-place lifecycle actions: Confirm, Check-in to OPD Queue, Reschedule with slot picker, and Cancel with reason.
- **Quick Walk-In & Live OPD Queue**:
  - Daily-reset atomic token numbering (`OPD-001`, `OPD-002`) per clinic, doctor, and date.
  - Multi-doctor queue table with priority triage (Emergency, Senior Citizen, Child, Normal).
  - Prominent "Call Next Patient" orchestration.
  - Queue actions: Call In, Complete, Put on Hold, Resume, Transfer Doctor, Cancel.
  - Quick Walk-in Modal with direct token generation and immediate A5 print trigger.
- **Waiting-Room TV Display**:
  - Dedicated fullscreen kiosk mode (`/opd/display`) optimized for 1920×1080 monitors.
  - Doctor consultation pods, currently serving token with audio-visual calling badge, upcoming queue chips.
  - Live clock, date, clinic branch header, footer ticker, and anonymized patient privacy display.
- **A5 Token Slip Printing**:
  - Exact 148 × 210 mm portrait layout using `@page { size: A5 portrait; margin: 8mm; }`.
  - Clinic logo, branch details, token code, patient UHID, room number, check-in time, instructions, and barcode stamp.
- **Testing & Verification**:
  - 14/14 automated integration tests passing (`apps/api/src/tests/phase2.test.ts`).
  - Monorepo full build passing with zero errors across all packages and apps.

## Completed Subsequent Phases

- Phase 3: Doctor Consultation, Clinical Notes & Digital Prescription (EMR).
- Phase 4: Clinic Services, Procedures & Billing / Invoicing.
- Phase 5: Pharmacy Management, Medicine Inventory & Dispensing.
- Phase 6: Financial Operations, Expenses & Cashbook Accounting.
- Phase 7: Doctor & Employee Management, Attendance, Shifts & Payroll.

## Removed Phases

- Phase 8: Multi-Branch SaaS & System Settings (replaced with standalone clinic settings)

## Strict Exclusions Maintained

- ZERO Laboratory Management (no lab routes, schemas, models, or UI elements).
- ZERO IPD, Hospital Bed Management, ICU, or Operation Theatre modules.
- ZERO Super Admin / Platform Administration.
- ZERO SaaS Subscriptions / Plans / Billing.

## Phase 4: Billing, Payments, A5 Printing & Cash Management (IMPLEMENTED)

### Backend APIs & Models
- **Service Master**: Service categories, service pricing rules (doctor/branch-specific, effective-dated), price revision history
- **Invoice Management**: Draft/finalize/cancel workflow, server-side calculation, integer paise arithmetic, invoice snapshots, configurable invoice numbering (atomic sequences)
- **Payment Collection**: Cash, UPI, card, bank transfer, cheque; split payments; partial payments; pending due collection
- **Patient Advances**: Advance receipt, allocation to invoices, balance tracking, refund eligible unused advance
- **Refunds**: Request/approve/process workflow, refund amount validation (cannot exceed eligible collected amount)
- **Credit Notes**: Credit adjustments against invoices with tax adjustment, PDF generation
- **Cash Counter**: Open/close cash sessions, cash movement tracking, multiple cashiers and shifts
- **Day Closing**: Cash reconciliation, denomination counting, discrepancy tracking, manager approval
- **Accounting Foundation**: Chart of accounts, journal entries (double-entry), balanced posting, idempotency protection
- **Doctor Revenue**: Billed vs collected tracking, commission basis preparation
- **A5 PDF Generation**: Puppeteer-based, exact 148mm x 210mm, 8mm margins, invoice/receipt/advance/credit note templates
- **Amount in Words**: Indian crore/lakh format with rupees and paise
- **Print Settings**: Per-clinic/branch A5 print configuration with live preview
- **Billing Reports**: Daily/weekly/monthly/annual reports, payment mode breakdown, doctor/branch/cashier reports
- **Notifications**: Billing event notifications via outbox events
- **Audit Logging**: All financial events audited with user, role, clinic, branch, correlation ID

### Frontend Pages
- **Billing Dashboard**: Real-time metrics (billed, collected, outstanding, refunds), payment mode breakdown
- **Invoice Workspace**: Two-column layout, patient search (name/mobile/UHID/appointment/token), item management, discounts, taxes, totals
- **All Invoices**: Invoice directory with filtering, pagination, actions (view/print/collect/refund/cancel)
- **Payments**: Payment collection history with receipts
- **Pending Dues**: Unpaid/partially paid invoice tracking with collection
- **Patient Advances**: Advance receipt and balance tracking
- **Refunds**: Refund request and approval workflow
- **Credit Notes**: Credit note management
- **Cash Counter**: Cash session management for cashiers
- **Day Closing**: Daily cash reconciliation and closing
- **Billing Reports**: Report generation with PDF/Excel export
- **Billing Settings**: Invoice numbering, print templates, payment methods, discount limits

### Sidebar Navigation
- Billing group with 12 items: Dashboard, New Invoice, All Invoices, Payments, Pending Dues, Patient Advances, Refunds, Credit Notes, Cash Counter, Day Closing, Billing Reports, Billing Settings
- Permission-based display for each item

### Known Limitations
- Provider-backed email, SMS, WhatsApp, payments require live credentials
- Physical printer testing not performed (browser print only)
- A5 PDF visual inspection pending
- Razorpay webhook integration requires live credentials for testing
