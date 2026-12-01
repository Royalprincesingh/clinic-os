import type { ID, UserRole } from '@clinic-os/shared-types';

// ============================================================================
// Permission Constants (Clinic & Pharmacy Billing Software — Billing scope only)
// ============================================================================

export const PERMISSIONS = {
  // Overview
  DASHBOARD_VIEW: 'dashboard:view',

  // Patients & Clinical Records
  PATIENTS_READ: 'patients:read',
  PATIENTS_WRITE: 'patients:write',
  PATIENTS_DELETE: 'patients:delete',

  // Doctors
  DOCTORS_READ: 'doctors:read',
  DOCTORS_WRITE: 'doctors:write',

  // Appointments, OPD & Vitals
  APPOINTMENTS_READ: 'appointments:read',
  APPOINTMENTS_WRITE: 'appointments:write',
  OPD_READ: 'opd:read',
  OPD_MANAGE: 'opd:manage',
  VITALS_READ: 'vitals:read',
  VITALS_WRITE: 'vitals:write',

  // Consultations & Prescriptions
  CONSULTATIONS_READ: 'consultations:read',
  CONSULTATIONS_WRITE: 'consultations:write',
  PRESCRIPTIONS_READ: 'prescriptions:read',
  PRESCRIPTIONS_WRITE: 'prescriptions:write',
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

  // Finance, Accounts, Expenses & Reports
  FINANCE_READ: 'finance:read',
  FINANCE_MANAGE: 'finance:manage',
  ACCOUNTS_READ: 'accounts:read',
  ACCOUNTS_MANAGE: 'accounts:manage',
  EXPENSES_READ: 'expenses:read',
  EXPENSES_MANAGE: 'expenses:manage',
  REPORTS_VIEW: 'reports:view',

  // Administration, Users, Branches & Audit
  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  ROLES_MANAGE: 'roles:manage',
  SETTINGS_MANAGE: 'settings:manage',
  BRANCHES_MANAGE: 'branches:manage',
  AUDIT_LOGS_VIEW: 'audit_logs:view'
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: readonly Permission[] = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  // 1. Clinic Owner — full clinic control across all branches (highest role)
  clinic_owner: ALL_PERMISSIONS,

  // 2. Branch Admin — branch-scoped administration and staff management
  branch_admin: [
    PERMISSIONS.SERVICES_MANAGE,
    PERMISSIONS.SERVICES_READ,
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.PATIENTS_WRITE,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.DOCTORS_WRITE,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_WRITE,
    PERMISSIONS.BILLING_VOID,
    PERMISSIONS.PAYMENTS_COLLECT,
    PERMISSIONS.REFUNDS_APPROVE,
    PERMISSIONS.PHARMACY_READ,
    PERMISSIONS.PHARMACY_DISPENSE,
    PERMISSIONS.EXPENSES_READ,
    PERMISSIONS.EXPENSES_MANAGE,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.USERS_READ,
    PERMISSIONS.USERS_WRITE,
    PERMISSIONS.ROLES_MANAGE,
    PERMISSIONS.SETTINGS_MANAGE,
    PERMISSIONS.AUDIT_LOGS_VIEW
  ],

  // 3. Doctor — patient consultations, OPD & clinical prescriptions
  doctor: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.PHARMACY_READ,
    PERMISSIONS.REPORTS_VIEW
  ],

  // 4. Nurse — vitals, triage & patient records
  nurse: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.PATIENTS_WRITE,
    PERMISSIONS.DOCTORS_READ
  ],

  // 5. Receptionist — front-desk scheduling, registration & billing
  receptionist: [
    PERMISSIONS.SERVICES_READ,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.PATIENTS_WRITE,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_WRITE,
    PERMISSIONS.PAYMENTS_COLLECT,
    PERMISSIONS.PHARMACY_READ,
    PERMISSIONS.REPORTS_VIEW
  ],

  // 6. Pharmacist — medicine dispensing, OTC sales & inventory
  pharmacist: [
    PERMISSIONS.SERVICES_READ,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.PHARMACY_READ,
    PERMISSIONS.PHARMACY_DISPENSE,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_WRITE,
    PERMISSIONS.PAYMENTS_COLLECT,
    PERMISSIONS.REPORTS_VIEW
  ],

  // 7. Accountant — billing, payments, vouchers, ledgers, expenses & reports
  accountant: [
    PERMISSIONS.SERVICES_READ,
    PERMISSIONS.DOCTORS_READ,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_WRITE,
    PERMISSIONS.BILLING_VOID,
    PERMISSIONS.PAYMENTS_COLLECT,
    PERMISSIONS.REFUNDS_APPROVE,
    PERMISSIONS.FINANCE_READ,
    PERMISSIONS.EXPENSES_READ,
    PERMISSIONS.EXPENSES_MANAGE,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.USERS_READ
  ],

  // 8. HR Manager — employee records, attendance & payroll
  hr_manager: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.USERS_READ,
    PERMISSIONS.REPORTS_VIEW
  ],

  // 9. General Clinic Staff
  staff: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ
  ],

  // 10. Patient — self-service portal
  patient: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PATIENTS_READ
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
  return false;
}

export function isPatientRole(role: UserRole): boolean {
  return false;
}

export function isClinicRole(role: UserRole): boolean {
  return true;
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
 * Admin (or explicit isClinicWideAdmin) have access across clinic branches.
 */
export function hasBranchAccess(context: BranchPermissionContext, branchId: ID): boolean {
  if (!branchId) return false;

  if (context.userRole === 'clinic_owner' || context.isClinicWideAdmin) {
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
