# Requirements Traceability Matrix

Last updated: 2026-11-28 (Phase 2 Completed)

| Requirement | Module | Frontend Screen / Component | Backend API / Endpoint | Domain Model | Permissions | Verification Status |
|:---|:---|:---|:---|:---|:---|:---:|
| Oxford Blue + Ice Blue Design | UI System | Clinic Shell, CSS variables | N/A | N/A | Authenticated Staff | Implemented & Verified |
| Responsive Application Shell | Layout | `AppShell.tsx`, `PageHeader.tsx` | N/A | N/A | Authenticated Staff | Implemented & Verified |
| Single Clinic Isolation | Security | `clinicStore.ts`, Axios headers | Server tenant middleware | All Schemas | Clinic & Branch Boundary | Implemented & Verified |
| Patient Directory | Patients | `PatientsPage.tsx` | `GET /api/v1/patients` | `PatientModel` | `patients:read` | 14/14 Tests Passed |
| Duplicate Detection | Patients | `PatientFormPage.tsx` | `POST /api/v1/patients/check-duplicates` | `PatientModel` | `patients:read` | 14/14 Tests Passed |
| Fast Patient Registration | Patients | `PatientFormPage.tsx` | `POST /api/v1/patients` | `PatientModel` | `patients:write` | 14/14 Tests Passed |
| Atomic UHID Generation | Patients | UHID Display (`PT-00000X`) | `getNextSequence('uhid')` | `NumberingSequenceModel` | System | 14/14 Tests Passed |
| Patient Profile & Tabs | Patients | `PatientDetailPage.tsx` | `GET /api/v1/patients/:id` | `PatientModel` | `patients:read` | Implemented & Verified |
| Doctor Availability Foundation | Doctors | `AppointmentsPage.tsx` | `GET /api/v1/doctors` | `DoctorModel` | `doctors:read` | 14/14 Tests Passed |
| Live 15-min Slot Generator | Doctors | `AppointmentFormPage.tsx` | `GET /api/v1/doctors/:id/slots` | `DoctorModel`, `AppointmentModel` | `appointments:read` | 14/14 Tests Passed |
| Appointment Multi-View | Appointments | `AppointmentsPage.tsx` | `GET /api/v1/appointments` | `AppointmentModel` | `appointments:read` | 14/14 Tests Passed |
| Collision Prevention | Appointments | `AppointmentFormPage.tsx` | `POST /api/v1/appointments` | `AppointmentModel` (Conflict Index) | `appointments:write` | 14/14 Tests Passed (HTTP 409) |
| Appointment Status Lifecycle | Appointments | `AppointmentsPage.tsx` | `PATCH /api/v1/appointments/:id/status` | `AppointmentModel` | `appointments:write` | 14/14 Tests Passed |
| Direct OPD Check-In | Appointments | `AppointmentsPage.tsx` | `POST /api/v1/appointments/:id/check-in` | `AppointmentModel`, `OpdTokenModel` | `appointments:write` | 14/14 Tests Passed |
| Daily Reset Token Sequence | OPD Queue | Token Badge (`OPD-00X`) | `getNextSequence('opd_token')` | `NumberingSequenceModel` | `opd:write` | 14/14 Tests Passed |
| Multi-Doctor Live OPD Queue | OPD Queue | `OpdQueuePage.tsx` | `GET /api/v1/opd` | `OpdTokenModel` | `opd:read` | 14/14 Tests Passed |
| Call Next Patient | OPD Queue | `OpdQueuePage.tsx` | `POST /api/v1/opd/call-next` | `OpdTokenModel` | `opd:write` | 14/14 Tests Passed |
| Token Status & Transfer | OPD Queue | `OpdQueuePage.tsx` | `PATCH /api/v1/opd/:id/status`, `POST /api/v1/opd/:id/transfer` | `OpdTokenModel` | `opd:write` | Implemented & Verified |
| Quick Walk-in Registration | OPD Queue | `OpdQueuePage.tsx` (Modal) | `POST /api/v1/opd` | `OpdTokenModel` | `opd:write` | 14/14 Tests Passed |
| Waiting-Room TV Display | OPD Queue | `WaitingRoomDisplay.tsx` (`/opd/display`) | `GET /api/v1/opd`, `GET /api/v1/doctors` | `OpdTokenModel` | Public / Kiosk | Implemented & Verified |
| A5 Token Slip Print | Printing | `TokenSlipModal.tsx` | `GET /api/v1/opd/:id/slip` | `OpdTokenModel` | `opd:read` | 14/14 Tests Passed |
| Real DB Dashboard Metrics | Dashboard | `DashboardPage.tsx` | `GET /api/v1/dashboard` | Aggregated DB Queries | `dashboard:read` | 14/14 Tests Passed |
| Laboratory Exclusion | Global | Zero lab routes or components | Zero lab routes or models | N/A | N/A | Maintained & Verified |
| IPD / ICU / OT Exclusion | Global | Zero hospital/bed management | Zero IPD routes or models | N/A | N/A | Maintained & Verified |

## Phase 4 Requirements

| Requirement | Module | Frontend | API / Model | Permission | Test | Status |
|-------------|--------|----------|-------------|------------|------|--------|
| Billing Dashboard | Billing | BillingDashboardPage | GET /billing/dashboard-stats | BILLING_READ, DASHBOARD_VIEW | Pending | Implemented |
| New Invoice Workspace | Billing | InvoiceWorkspacePage | POST /billing/draft, POST /billing/calculate | BILLING_WRITE | Pending | Implemented |
| All Invoices | Billing | InvoiceDirectoryPage | GET /billing | BILLING_READ | Pending | Implemented |
| Payments | Payments | PaymentsPage | POST /payments, GET /payments | PAYMENTS_COLLECT | Pending | Implemented |
| Split Payment | Payments | InvoiceWorkspacePage | POST /payments/split | PAYMENTS_COLLECT | Pending | Implemented |
| Partial Payment | Payments | PendingDuesPage | POST /payments/pending-due | PAYMENTS_COLLECT | Pending | Implemented |
| Patient Advances | Payments | AdvancesPage | POST /payments/advance, GET /payments/advance/balance | PAYMENTS_COLLECT | Pending | Implemented |
| Refunds | Payments | RefundsPage | POST /payments/refund, POST /payments/refund/:id/approve, POST /payments/refund/:id/process | REFUNDS_APPROVE, BILLING_WRITE | Pending | Implemented |
| Credit Notes | Payments | CreditNotesPage | POST /payments/credit-note, GET /payments/credit-notes | BILLING_WRITE, BILLING_READ | Pending | Implemented |
| Cash Counter | Cash Management | CashCounterPage | POST /payments/cash-session/open, POST /payments/cash-movement | PAYMENTS_COLLECT | Pending | Implemented |
| Day Closing | Cash Management | DayClosingPage | POST /payments/cash-closing, GET /payments/cash-closings | BILLING_READ | Pending | Implemented |
| A5 Invoice PDF | Print | InvoiceWorkspacePage | GET /billing/:id/pdf/invoice | BILLING_READ | Pending | Implemented |
| A5 Payment Receipt PDF | Print | PaymentsPage | GET /billing/:id/pdf/receipt | BILLING_READ | Pending | Implemented |
| A5 Advance Receipt PDF | Print | AdvancesPage | GET /billing/advance/:id/pdf | BILLING_READ | Pending | Implemented |
| A5 Credit Note PDF | Print | CreditNotesPage | GET /billing/credit-note/:id/pdf | BILLING_READ | Pending | Implemented |
| Print Settings | Settings | BillingSettingsPage | PrintSetting model | SETTINGS_MANAGE | Pending | Implemented |
| Invoice Numbering | Billing | BillingSettingsPage | InvoiceSequence model | SETTINGS_MANAGE | Pending | Implemented |
| Service Master | Services | ModuleWorkspacePage | POST/GET/PATCH /services | SERVICES_READ, SERVICES_MANAGE | Pending | Implemented |
| Amount in Words | Utilities | All print pages | amountInWords() utility | N/A | Pending | Implemented |
| Accounting Foundation | Accounts | N/A | JournalEntry, JournalLine models | FINANCE_READ | Pending | Implemented |
| Doctor Revenue | Billing | N/A | DoctorRevenue model | BILLING_READ | Pending | Implemented |
| Financial Audit | Audit | N/A | createAuditLog() for all financial events | AUDIT_LOGS_VIEW | Pending | Implemented |
| Role Permissions | Permissions | Sidebar guards | authorize() middleware | All billing permissions | Pending | Implemented |
| Tenant Isolation | Billing | N/A | requireTenantContext middleware | All roles | Pending | Implemented |
| Laboratory Exclusion | Global | No lab routes | No lab APIs | N/A | Repository scan | Maintained |
