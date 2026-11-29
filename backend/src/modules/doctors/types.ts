export interface CreateDoctorDto {
  userId?: string;
  doctorCode?: string;
  name: string;
  gender?: 'male' | 'female' | 'other';
  mobile: string;
  email?: string;
  specialization?: string;
  specializations?: string[];
  qualification?: string;
  qualifications?: string[];
  registrationNumber: string;
  registrationCouncil?: string;
  yearsOfExperience?: number;
  consultationFee?: number;
  consultationFeePaise?: number;
  followUpFee?: number;
  followUpFeePaise?: number;
  slotDurationMinutes?: number;
  defaultConsultationDurationMinutes?: number;
  isAvailable?: boolean;
  isAcceptingPatients?: boolean;
  status?: 'active' | 'on_leave' | 'inactive';
}

export type UpdateDoctorDto = Partial<CreateDoctorDto>;

export interface TimeSlot {
  time: string; // HH:mm format, e.g. "09:00"
  endTime: string;
  isAvailable: boolean;
  reason?: string;
}

export interface DoctorSlotsResponse {
  doctorId: string;
  date: string;
  slotDurationMinutes: number;
  slots: TimeSlot[];
}
