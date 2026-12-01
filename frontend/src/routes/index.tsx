import * as React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PERMISSIONS } from '@clinic-os/permissions';
import { LoadingPage } from '@/components/layout/LoadingPage';
import { useAuth } from '@/hooks/useAuth';
import {getPlatformToken} from '@/lib/platformSession';
import { ProtectedRoute } from './ProtectedRoute';
import { ClinicLayout } from '@/layouts';

// Public / Auth
const WorkspaceSupportPage = React.lazy(() => import('@/pages/platform/WorkspaceSupportPage'));
const PlatformPage = React.lazy(() => import('@/pages/platform/PlatformPage'));
const LoginPage = React.lazy(() => import('@/auth/LoginPage'));
const ForgotPasswordPage = React.lazy(() => import('@/auth/ForgotPasswordPage'));
const ResetPasswordPage = React.lazy(() => import('@/auth/ResetPasswordPage'));
const SetupPasswordPage = React.lazy(() => import('@/auth/SetupPasswordPage'));

// Clinic Pages
const DashboardPage = React.lazy(() => import('@/pages/dashboard/DashboardPage'));
const PatientsPage = React.lazy(() => import('@/pages/patients/PatientsPage'));
const PatientDetailPage = React.lazy(() => import('@/pages/patients/PatientDetailPage'));
const PatientFormPage = React.lazy(() => import('@/pages/patients/PatientFormPage'));
const DoctorsPage = React.lazy(() => import('@/pages/doctors/DoctorsPage'));
const ServicesPage = React.lazy(() => import('@/pages/services/ServicesPage'));
const UsersPage = React.lazy(() => import('@/pages/users/UsersPage'));
const BillingPage = React.lazy(() => import('@/pages/billing/BillingPage'));
const InvoiceDetailPage = React.lazy(() => import('@/pages/billing/InvoiceDetailPage'));
const InvoiceFormPage = React.lazy(() => import('@/pages/billing/InvoiceFormPage'));
const MedicineMasterPage = React.lazy(() => import('@/pages/pharmacy/MedicineMasterPage'));
const SettingsPage = React.lazy(() => import('@/pages/settings/SettingsPage'));
const IncomeExpensesPage = React.lazy(() => import('@/pages/finance/IncomeExpensesPage'));
const PendingDuesPage = React.lazy(() => import('@/pages/finance/PendingDuesPage'));
const PaymentsListPage = React.lazy(() => import('@/pages/finance/PaymentsListPage'));
const RefundsPage = React.lazy(() => import('@/pages/finance/RefundsPage'));
const PatientAdvancesPage = React.lazy(() => import('@/pages/finance/PatientAdvancesPage'));
const CreditNotesPage = React.lazy(() => import('@/pages/finance/CreditNotesPage'));
const DayClosingPage = React.lazy(() => import('@/pages/finance/DayClosingPage'));
const OperationalLedgerPage = React.lazy(() => import('@/pages/finance/OperationalLedgerPage'));
const ReportsHubPage = React.lazy(() => import('@/pages/reports/ReportsHubPage'));

function RootDispatcher() {
  const { user, isAuthenticated } = useAuth();
  if(getPlatformToken())return <Navigate to="/super-admin/dashboard" replace/>;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to="/clinic/dashboard" replace />;
}

export function AppRoutes() {
  return (
    <React.Suspense fallback={<LoadingPage />}>
      <Routes>
        {/* PUBLIC AUTH ROUTES (Single Unified Login) */}
        <Route path="/super-admin/login" element={<Navigate to="/login" replace/>} />
        <Route path="/super-admin/*" element={<PlatformPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/setup-password" element={<SetupPasswordPage />} />

        {/* Root entry point with role-based routing */}
        <Route path="/" element={<RootDispatcher />} />

        {/* CLINIC WORKSPACE (/clinic/*) */}
        <Route
          path="/clinic"
          element={
            <ProtectedRoute redirectTo="/login">
              <ClinicLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/clinic/dashboard" replace />} />
          <Route
            element={<ProtectedRoute requiredPermissions={[PERMISSIONS.DASHBOARD_VIEW]} />}
          >
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="support" element={<WorkspaceSupportPage />} />
          </Route>
          <Route
            element={<ProtectedRoute requiredPermissions={[PERMISSIONS.PATIENTS_READ]} />}
          >
            <Route path="patients" element={<PatientsPage />} />
            <Route path="patients/:id" element={<PatientDetailPage />} />
            <Route element={<ProtectedRoute requiredPermissions={[PERMISSIONS.PATIENTS_WRITE]} />}>
              <Route path="patients/form" element={<PatientFormPage />} />
              <Route path="patients/:id/edit" element={<PatientFormPage />} />
            </Route>
          </Route>
          <Route
            element={<ProtectedRoute requiredPermissions={[PERMISSIONS.DOCTORS_READ]} />}
          >
            <Route path="doctors" element={<DoctorsPage />} />
          </Route>
          <Route
            element={<ProtectedRoute requiredPermissions={[PERMISSIONS.SERVICES_READ]} />}
          >
            <Route path="services" element={<ServicesPage />} />
          </Route>
          <Route
            element={<ProtectedRoute requiredPermissions={[PERMISSIONS.USERS_READ]} />}
          >
            <Route path="users" element={<UsersPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermissions={[PERMISSIONS.BILLING_READ]} />}>
            <Route path="billing" element={<BillingPage />} />
            <Route path="billing/invoice/:id" element={<InvoiceDetailPage />} />
            <Route element={<ProtectedRoute requiredPermissions={[PERMISSIONS.BILLING_WRITE]} />}>
              <Route path="billing/invoice/new" element={<InvoiceFormPage />} />
              <Route path="billing/create" element={<InvoiceFormPage />} />
            </Route>
            <Route path="billing/pending-dues" element={<PendingDuesPage />} />
            <Route path="billing/payments" element={<PaymentsListPage />} />
            <Route path="billing/advances" element={<PatientAdvancesPage />} />
            <Route path="billing/credit-notes" element={<CreditNotesPage />} />
            <Route path="billing/refunds" element={<RefundsPage />} />
            <Route path="billing/day-closing" element={<DayClosingPage />} />
            <Route path="billing/*" element={<Navigate to="/clinic/billing" replace />} />
          </Route>
          <Route
            element={<ProtectedRoute requiredPermissions={[PERMISSIONS.PHARMACY_READ]} />}>
            <Route path="pharmacy/medicines" element={<MedicineMasterPage />} />
          </Route>
          <Route
            element={<ProtectedRoute requiredPermissions={[PERMISSIONS.EXPENSES_READ]} />}>
            <Route path="expenses" element={<IncomeExpensesPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermissions={[PERMISSIONS.FINANCE_READ]} />}><Route path="accounts" element={<OperationalLedgerPage />} /></Route>
          <Route
            element={<ProtectedRoute requiredPermissions={[PERMISSIONS.REPORTS_VIEW]} />}>
            <Route path="reports" element={<ReportsHubPage />} />
            <Route path="reports/*" element={<ReportsHubPage />} />
          </Route>
          <Route
            element={<ProtectedRoute requiredPermissions={[PERMISSIONS.SETTINGS_MANAGE]} />}>
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>

        {/* Global Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </React.Suspense>
  );
}
