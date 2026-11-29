import * as React from 'react';

export const DashboardPage = React.lazy(() => import('../pages/dashboard/DashboardPage'));
export const PatientsPage = React.lazy(() => import('../pages/patients/PatientsPage'));
export const PatientDetailPage = React.lazy(() => import('../pages/patients/PatientDetailPage'));
export const PatientFormPage = React.lazy(() => import('../pages/patients/PatientFormPage'));
export const AppointmentsPage = React.lazy(() => import('../pages/common/ModuleWorkspacePage'));
export const AppointmentFormPage = React.lazy(() => import('../pages/common/ModuleWorkspacePage'));
export const OpdQueuePage = React.lazy(() => import('../pages/common/ModuleWorkspacePage'));
export const ConsultationPage = React.lazy(() => import('../pages/common/ModuleWorkspacePage'));
export const PrescriptionsPage = React.lazy(() => import('../pages/common/ModuleWorkspacePage'));
export const BillingPage = React.lazy(() => import('../pages/billing/BillingPage'));
export const PharmacyDashboardPage = React.lazy(() => import('../pages/common/ModuleWorkspacePage'));
export const MedicineMasterPage = React.lazy(() => import('../pages/pharmacy/MedicineMasterPage'));
export const PosPage = React.lazy(() => import('../pages/common/ModuleWorkspacePage'));
export const SettingsPage = React.lazy(() => import('../pages/settings/SettingsPage'));
export const ModuleWorkspacePage = React.lazy(() => import('../pages/common/ModuleWorkspacePage'));
