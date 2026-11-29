import type { ID, UserRole } from '../types/index.js';

// ============================================================================
// Permission Constants (Clinic OS RBAC — Strictly NO laboratory permissions)
// ============================================================================

export const PERMISSIONS = {
  // Overview
  DASHBOARD_VIEW: 'dashboard:view',

  // Patients & Clinical Records
  PATIENTS_READ: 'patients:read',
  PATIENTS_WRITE: 'patients:write',
  PATIENTS_DELETE: 'patients:delete',

  // Doctors & Scheduling
  DOCTORS_READ: 'doctors:read',
  DOCTORS_WRITE: 'doctors:write',

  // Appointments
  APPOINTMENTS_READ: 'appointments:read',
  APPOINTMENTS_WRITE: 'appointments:write',

  // OPD Queue & Vitals
  OPD_READ: 'opd:read',
  OPD_MANAGE: 'opd:manage',
  VITALS_READ: 'vitals:read',
  VITALS_WRITE: 'vitals:write',

  // Consultations & Prescriptions
  CONSULTATIONS_READ: 'consultations:read',
  CONSULTATIONS_WRITE: 'consultations:write',
  PRESCRIPTIONS_READ: 'prescriptions:read',
  PRESCRIPTIONS_WRITE: 'prescriptions:write',

  // Follow-ups, Documents & Notifications
  FOLLOWUPS_READ: 'followups:read',
  FOLLOWUPS_WRITE: 'followups:write',
  DOCUMENTS_READ: 'documents:read',
  DOCUMENTS_WRITE: 'documents:write',
  NOTIFICATIONS_SEND: 'notifications:send',

  // Services, Billing & Payments
  SERVICES_READ: 'services:read',
  SERVICES_MANAGE: 'services:manage',
  BILLING_READ: 'billing:read',
  BILLING_WRITE: 'billing:write',
  BILLING_VOID: 'billing:void',
  PAYMENTS_COLLECT: 'payments:collect',
  REFUNDS_APPROVE: 'refunds:approve',

  // Pharmacy & Inventory
  PHARMACY_READ: 'pharmacy:read',
  PHARMACY_DISPENSE: 'pharmacy:dispense',
  INVENTORY_MANAGE: 'inventory:manage',
  PURCHASES_MANAGE: 'purchases:manage',
  SUPPLIERS_MANAGE: 'suppliers:manage',

  // HR, Attendance, Leaves & Payroll
  HR_READ: 'hr:read',
  HR_MANAGE: 'hr:manage',
  ATTENDANCE_MANAGE: 'attendance:manage',
  LEAVES_APPROVE: 'leaves:approve',
  PAYROLL_MANAGE: 'payroll:manage',

  // Finance, Expenses & Reports
  FINANCE_READ: 'finance:read',
  FINANCE_MANAGE: 'finance:manage',
  EXPENSES_READ: 'expenses:read',
  EXPENSES_MANAGE: 'expenses:manage',
  REPORTS_VIEW: 'reports:view',

  // Administration, Users, Branches & Audit
  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  ROLES_MANAGE: 'roles:manage',
  SETTINGS_MANAGE: 'settings:manage',
  BRANCHES_MANAGE: 'branches:manage',
  AUDIT_LOGS_VIEW: 'audit_logs:view',

  // Patient Portal Self-Service
  PORTAL_PROFILE_READ: 'portal:profile:read',
  PORTAL_APPOINTMENTS_READ: 'portal:appointments:read',
  PORTAL_APPOINTMENTS_WRITE: 'portal:appointments:write',
  PORTAL_PRESCRIPTIONS_READ: 'portal:prescriptions:read',
  PORTAL_INVOICES_READ: 'portal:invoices:read',

  // Super Admin Platform
  PLATFORM_TENANTS_MANAGE: 'platform:tenants:manage',
  PLATFORM_SUBSCRIPTIONS_MANAGE: 'platform:subscriptions:manage',
  PLATFORM_SUPPORT_MANAGE: 'platform:support:manage'
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: readonly Permission[] = Object.values(PERMISSIONS);

// ============================================================================
// Role-Permission Mappings (All 13 Roles)
// ============================================================================

const CLINIC_OWNER_PERMISSIONS: readonly Permission[] = [
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.PATIENTS_READ,
  PERMISSIONS.PATIENTS_WRITE,
  PERMISSIONS.PATIENTS_DELETE,
  PERMISSIONS.DOCTORS_READ,
  PERMISSIONS.DOCTORS_WRITE,
  PERMISSIONS.APPOINTMENTS_READ,
  PERMISSIONS.APPOINTMENTS_WRITE,
  PERMISSIONS.OPD_READ,
  PERMISSIONS.OPD_MANAGE,
  PERMISSIONS.VITALS_READ,
  PERMISSIONS.VITALS_WRITE,
  PERMISSIONS.CONSULTATIONS_READ,
  PERMISSIONS.CONSULTATIONS_WRITE,
  PERMISSIONS.PRESCRIPTIONS_READ,
  PERMISSIONS.PRESCRIPTIONS_WRITE,
  PERMISSIONS.FOLLOWUPS_READ,
  PERMISSIONS.FOLLOWUPS_WRITE,
  PERMISSIONS.DOCUMENTS_READ,
  PERMISSIONS.DOCUMENTS_WRITE,
  PERMISSIONS.NOTIFICATIONS_SEND,
  PERMISSIONS.SERVICES_READ,
  PERMISSIONS.SERVICES_MANAGE,
  PERMISSIONS.BILLING_READ,
  PERMISSIONS.BILLING_WRITE,
  PERMISSIONS.BILLING_VOID,
  PERMISSIONS.PAYMENTS_COLLECT,
  PERMISSIONS.REFUNDS_APPROVE,
  PERMISSIONS.PHARMACY_READ,
  PERMISSIONS.PHARMACY_DISPENSE,
  PERMISSIONS.INVENTORY_MANAGE,
  PERMISSIONS.PURCHASES_MANAGE,
  PERMISSIONS.SUPPLIERS_MANAGE,
  PERMISSIONS.HR_READ,
  PERMISSIONS.HR_MANAGE,
  PERMISSIONS.ATTENDANCE_MANAGE,
  PERMISSIONS.LEAVES_APPROVE,
  PERMISSIONS.PAYROLL_MANAGE,
  PERMISSIONS.FINANCE_READ,
  PERMISSIONS.FINANCE_MANAGE,
  PERMISSIONS.EXPENSES_READ,
  PERMISSIONS.EXPENSES_MANAGE,
  PERMISSIONS.REPORTS_VIEW,
  PERMISSIONS.USERS_READ,
  PERMISSIONS.USERS_WRITE,
  PERMISSIONS.ROLES_MANAGE,
  PERMISSIONS.SETTINGS_MANAGE,
  PERMISSIONS.BRANCHES_MANAGE,
  PERMISSIONS.AUDIT_LOGS_VIEW
];

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  // 1. Platform Super Admin
  super_admin: ALL_PERMISSIONS,

  // 2. Platform Support Engineer
  platform_support: [
    PERMISSIONS.PLATFORM_SUPPORT_MANAGE,
    PERMISSIONS.AUDIT_LOGS_VIEW,
    PERMISSIONS.REPORTS_VIEW
  ],

  // 3. Platform Finance
  platform_finance: [
    PERMISSIONS.PLATFORM_SUBSCRIPTIONS_MANAGE,
    PERMISSIONS.FINANCE_READ,
    PERMISSIONS.REPORTS_VIEW
  ],

  // 4. Clinic Owner (Full tenant control across all branches)
  clinic_owner: CLINIC_OWNER_PERMISSIONS,

  // 5. Branch Admin (Branch-scoped operations & staff management)
  branch_admin: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.PATIENTS_WRITE,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.DOCTORS_WRITE,
    PERMISSIONS.APPOINTMENTS_READ,
    PERMISSIONS.APPOINTMENTS_WRITE,
    PERMISSIONS.OPD_READ,
    PERMISSIONS.OPD_MANAGE,
    PERMISSIONS.VITALS_READ,
    PERMISSIONS.VITALS_WRITE,
    PERMISSIONS.FOLLOWUPS_READ,
    PERMISSIONS.FOLLOWUPS_WRITE,
    PERMISSIONS.DOCUMENTS_READ,
    PERMISSIONS.DOCUMENTS_WRITE,
    PERMISSIONS.NOTIFICATIONS_SEND,
    PERMISSIONS.SERVICES_READ,
    PERMISSIONS.SERVICES_MANAGE,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_WRITE,
    PERMISSIONS.PAYMENTS_COLLECT,
    PERMISSIONS.REFUNDS_APPROVE,
    PERMISSIONS.PHARMACY_READ,
    PERMISSIONS.INVENTORY_MANAGE,
    PERMISSIONS.PURCHASES_MANAGE,
    PERMISSIONS.SUPPLIERS_MANAGE,
    PERMISSIONS.HR_READ,
    PERMISSIONS.HR_MANAGE,
    PERMISSIONS.ATTENDANCE_MANAGE,
    PERMISSIONS.LEAVES_APPROVE,
    PERMISSIONS.FINANCE_READ,
    PERMISSIONS.EXPENSES_READ,
    PERMISSIONS.EXPENSES_MANAGE,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.USERS_READ,
    PERMISSIONS.USERS_WRITE,
    PERMISSIONS.SETTINGS_MANAGE
  ],

  // 6. Doctor
  doctor: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.APPOINTMENTS_READ,
    PERMISSIONS.OPD_READ,
    PERMISSIONS.VITALS_READ,
    PERMISSIONS.VITALS_WRITE,
    PERMISSIONS.CONSULTATIONS_READ,
    PERMISSIONS.CONSULTATIONS_WRITE,
    PERMISSIONS.PRESCRIPTIONS_READ,
    PERMISSIONS.PRESCRIPTIONS_WRITE,
    PERMISSIONS.FOLLOWUPS_READ,
    PERMISSIONS.FOLLOWUPS_WRITE,
    PERMISSIONS.DOCUMENTS_READ,
    PERMISSIONS.DOCUMENTS_WRITE,
    PERMISSIONS.SERVICES_READ,
    PERMISSIONS.PHARMACY_READ
  ],

  // 7. Nurse
  nurse: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.PATIENTS_WRITE,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.APPOINTMENTS_READ,
    PERMISSIONS.OPD_READ,
    PERMISSIONS.OPD_MANAGE,
    PERMISSIONS.VITALS_READ,
    PERMISSIONS.VITALS_WRITE,
    PERMISSIONS.CONSULTATIONS_READ,
    PERMISSIONS.PRESCRIPTIONS_READ,
    PERMISSIONS.FOLLOWUPS_READ,
    PERMISSIONS.DOCUMENTS_READ,
    PERMISSIONS.DOCUMENTS_WRITE
  ],

  // 8. Receptionist / Front Desk
  receptionist: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.PATIENTS_WRITE,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.APPOINTMENTS_READ,
    PERMISSIONS.APPOINTMENTS_WRITE,
    PERMISSIONS.OPD_READ,
    PERMISSIONS.OPD_MANAGE,
    PERMISSIONS.VITALS_READ,
    PERMISSIONS.VITALS_WRITE,
    PERMISSIONS.FOLLOWUPS_READ,
    PERMISSIONS.FOLLOWUPS_WRITE,
    PERMISSIONS.DOCUMENTS_READ,
    PERMISSIONS.DOCUMENTS_WRITE,
    PERMISSIONS.NOTIFICATIONS_SEND,
    PERMISSIONS.SERVICES_READ,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_WRITE,
    PERMISSIONS.PAYMENTS_COLLECT
  ],

  // 9. Pharmacist
  pharmacist: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.PRESCRIPTIONS_READ,
    PERMISSIONS.PHARMACY_READ,
    PERMISSIONS.PHARMACY_DISPENSE,
    PERMISSIONS.INVENTORY_MANAGE,
    PERMISSIONS.PURCHASES_MANAGE,
    PERMISSIONS.SUPPLIERS_MANAGE,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_WRITE,
    PERMISSIONS.PAYMENTS_COLLECT
  ],

  // 10. Accountant
  accountant: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.SERVICES_READ,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_VOID,
    PERMISSIONS.PAYMENTS_COLLECT,
    PERMISSIONS.REFUNDS_APPROVE,
    PERMISSIONS.PURCHASES_MANAGE,
    PERMISSIONS.SUPPLIERS_MANAGE,
    PERMISSIONS.PAYROLL_MANAGE,
    PERMISSIONS.FINANCE_READ,
    PERMISSIONS.FINANCE_MANAGE,
    PERMISSIONS.EXPENSES_READ,
    PERMISSIONS.EXPENSES_MANAGE,
    PERMISSIONS.REPORTS_VIEW
  ],

  // 11. HR Manager
  hr_manager: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.HR_READ,
    PERMISSIONS.HR_MANAGE,
    PERMISSIONS.ATTENDANCE_MANAGE,
    PERMISSIONS.LEAVES_APPROVE,
    PERMISSIONS.PAYROLL_MANAGE,
    PERMISSIONS.USERS_READ,
    PERMISSIONS.REPORTS_VIEW
  ],

  // 12. General Clinic Staff
  staff: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.APPOINTMENTS_READ,
    PERMISSIONS.OPD_READ,
    PERMISSIONS.VITALS_READ
  ],

  // 13. Patient (Self-service Patient Portal)
  patient: [
    PERMISSIONS.PORTAL_PROFILE_READ,
    PERMISSIONS.PORTAL_APPOINTMENTS_READ,
    PERMISSIONS.PORTAL_APPOINTMENTS_WRITE,
    PERMISSIONS.PORTAL_PRESCRIPTIONS_READ,
    PERMISSIONS.PORTAL_INVOICES_READ
  ]
};

// ============================================================================
// Permission Checking Utilities
// ============================================================================

export function hasPermission(
  granted: readonly string[],
  required: Permission | readonly Permission[]
): boolean {
  const requiredList = Array.isArray(required) ? required : [required];
  return requiredList.every((perm) => granted.includes(perm));
}

export function hasAllPermissions(
  granted: readonly string[],
  required: readonly Permission[]
): boolean {
  return required.every((perm) => granted.includes(perm));
}

export function hasAnyPermission(
  granted: readonly string[],
  required: readonly Permission[]
): boolean {
  return required.some((perm) => granted.includes(perm));
}

export function getPermissionsForRole(role: UserRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function getPermissionsForRoles(roles: readonly UserRole[]): Permission[] {
  const merged = new Set<Permission>();
  for (const role of roles) {
    for (const perm of getPermissionsForRole(role)) {
      merged.add(perm);
    }
  }
  return Array.from(merged);
}

export function isPlatformRole(role: UserRole): boolean {
  return role === 'super_admin' || role === 'platform_support' || role === 'platform_finance';
}

export function isPatientRole(role: UserRole): boolean {
  return role === 'patient';
}

export function isClinicRole(role: UserRole): boolean {
  return !isPlatformRole(role) && !isPatientRole(role);
}

// ============================================================================
// Branch-Level Permission Support
// ============================================================================

export interface BranchPermissionGrant {
  branchId: ID;
  role?: UserRole;
  permissions?: readonly Permission[];
  deniedPermissions?: readonly Permission[];
  isPrimary?: boolean;
}

export interface BranchPermissionContext {
  userRole: UserRole;
  globalPermissions: readonly string[];
  allowedBranchIds?: readonly ID[];
  branchGrants?: readonly BranchPermissionGrant[];
  isClinicWideAdmin?: boolean;
}

/**
 * Checks whether an actor can access a specific branch.
 * Platform super_admin and clinic_owner (or explicit isClinicWideAdmin) have access across clinic branches.
 */
export function hasBranchAccess(context: BranchPermissionContext, branchId: ID): boolean {
  if (!branchId) return false;

  if (context.userRole === 'super_admin' || context.userRole === 'clinic_owner' || context.isClinicWideAdmin) {
    return true;
  }

  if (context.branchGrants?.some((grant) => grant.branchId === branchId)) {
    return true;
  }

  if (context.allowedBranchIds && context.allowedBranchIds.length > 0) {
    return context.allowedBranchIds.includes(branchId);
  }

  return false;
}

/**
 * Computes effective permission strings for a specific branch, combining global grants
 * with branch-level role/permission overrides and explicit denials.
 */
export function getEffectiveBranchPermissions(
  context: BranchPermissionContext,
  branchId: ID
): string[] {
  if (!hasBranchAccess(context, branchId)) {
    return [];
  }

  const effective = new Set<string>(
    context.globalPermissions.length > 0
      ? context.globalPermissions
      : getPermissionsForRole(context.userRole)
  );

  const branchGrant = context.branchGrants?.find((grant) => grant.branchId === branchId);
  if (branchGrant) {
    if (branchGrant.role) {
      for (const perm of getPermissionsForRole(branchGrant.role)) {
        effective.add(perm);
      }
    }
    if (branchGrant.permissions) {
      for (const perm of branchGrant.permissions) {
        effective.add(perm);
      }
    }
    if (branchGrant.deniedPermissions) {
      for (const denied of branchGrant.deniedPermissions) {
        effective.delete(denied);
      }
    }
  }

  return Array.from(effective);
}

/**
 * Verifies both branch access and required permission(s) within that branch.
 */
export function hasBranchPermission(
  context: BranchPermissionContext,
  branchId: ID,
  required: Permission | readonly Permission[]
): boolean {
  const branchPermissions = getEffectiveBranchPermissions(context, branchId);
  if (branchPermissions.length === 0) {
    return false;
  }
  return hasPermission(branchPermissions, required);
}

/**
 * Filters a list of branch IDs down to those the actor is permitted to access.
 */
export function filterAccessibleBranches(
  context: BranchPermissionContext,
  branchIds: readonly ID[]
): ID[] {
  return branchIds.filter((branchId) => hasBranchAccess(context, branchId));
}
