import type { Gender } from '@clinic-os/shared-types';

export interface EmergencyContactInput {
  name: string;
  relation: string;
  mobile: string;
  alternateMobile?: string;
}

export interface CreatePatientDto {
  name: string;
  mobile: string;
  alternateMobile?: string;
  gender: Gender;
  age?: number;
  ageUnit?: 'years' | 'months' | 'days';
  dateOfBirth?: string;
  email?: string;
  bloodGroup?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  occupation?: string;
  guardianName?: string;
  guardianRelation?: string;
  emergencyContact?: EmergencyContactInput;
  allergies?: string[];
  medicalConditions?: string[];
  referralSource?: string;
  notes?: string;
  status?: 'active' | 'inactive';
}

export type UpdatePatientDto = Partial<CreatePatientDto>;

export interface CheckDuplicatesDto {
  name: string;
  mobile: string;
  dateOfBirth?: string;
  age?: number;
}

export interface PatientFilterQuery {
  search?: string;
  gender?: string;
  bloodGroup?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  branchId?: string;
}
