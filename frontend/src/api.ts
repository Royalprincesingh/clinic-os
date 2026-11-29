const API_URL = import.meta.env.VITE_API_URL ?? '/api/v1';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  tenantId?: string;
  clinicId?: string;
  branchId?: string;
  permissions: string[];
}

export const session = {
  get token(): string | null {
    const raw = localStorage.getItem('clinic-os-token');
    if (raw) return raw;
    try {
      const auth = JSON.parse(localStorage.getItem('clinic-os-auth') ?? '{}');
      return auth?.state?.accessToken ?? null;
    } catch {
      return null;
    }
  },
  set(token: string, user: SessionUser) {
    localStorage.setItem('clinic-os-token', token);
    localStorage.setItem('clinic-os-user', JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem('clinic-os-token');
    localStorage.removeItem('clinic-os-user');
  },
  user(): SessionUser | null {
    try {
      const direct = JSON.parse(localStorage.getItem('clinic-os-user') ?? 'null');
      if (direct) return direct;
      const auth = JSON.parse(localStorage.getItem('clinic-os-auth') ?? '{}');
      const u = auth?.state?.user;
      if (u) {
        return {
          id: u.id ?? u._id,
          name: u.name,
          email: u.email,
          role: u.role,
          tenantId: u.tenantId ?? u.clinicId,
          clinicId: u.clinicId ?? u.tenantId,
          branchId: u.branchId,
          permissions: u.permissions ?? []
        };
      }
      return null;
    } catch {
      return null;
    }
  }
};

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data: T;
  meta?: PaginationMeta;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const defaultClinicId = '67484d720000000000000001';
  const defaultBranchId = '67484d720000000000000002';

  const user = session.user();
  let clinicId = user?.clinicId || user?.tenantId;
  let branchId = user?.branchId;
  if (!clinicId || !branchId) {
    try {
      const clinicStore = JSON.parse(localStorage.getItem('clinic-store') ?? '{}');
      if (!clinicId && clinicStore?.state?.clinicId) clinicId = clinicStore.state.clinicId;
      if (!branchId && clinicStore?.state?.activeBranchId) branchId = clinicStore.state.activeBranchId;
    } catch {}
  }
  clinicId = clinicId || defaultClinicId;
  branchId = branchId || defaultBranchId;

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(session.token ? { Authorization: `Bearer ${session.token}` } : {}),
      'x-clinic-id': clinicId,
      'x-branch-id': branchId,
      ...(options.headers as Record<string, string> | undefined)
    }
  });

  const payload = (await response.json().catch(() => ({}))) as Partial<ApiResponse<T>>;
  if (!response.ok) {
    throw new Error(payload.message ?? 'Unable to complete the request');
  }

  return (payload.meta !== undefined ? { data: payload.data, meta: payload.meta } : payload.data) as T;
}

// ==========================================
// Patient Interfaces & API
// ==========================================
export interface PatientRecord {
  _id: string;
  uhid: string;
  name: string;
  mobile: string;
  alternateMobile?: string;
  gender: 'Female' | 'Male' | 'Other' | string;
  age?: number;
  ageUnit?: 'years' | 'months' | 'days';
  dateOfBirth?: string;
  bloodGroup?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  occupation?: string;
  guardianName?: string;
  guardianRelation?: string;
  allergies?: string[];
  medicalConditions?: string[];
  referralSource?: string;
  notes?: string;
  status: 'active' | 'inactive' | 'archived';
  totalVisits: number;
  lastVisitAt?: string;
  createdAt?: string;
}

export interface CreatePatientPayload {
  name: string;
  mobile: string;
  alternateMobile?: string;
  gender: string;
  age?: number;
  ageUnit?: string;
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
  allergies?: string[];
  medicalConditions?: string[];
  referralSource?: string;
  notes?: string;
}

export interface PatientStats {
  total: number;
  newToday: number;
  repeatToday: number;
  active: number;
}

export const patientApi = {
  list(params: { search?: string; page?: number; limit?: number; gender?: string; bloodGroup?: string; status?: string } = {}): Promise<{ data: PatientRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.gender) query.set('gender', params.gender);
    if (params.bloodGroup) query.set('bloodGroup', params.bloodGroup);
    if (params.status) query.set('status', params.status);
    return request<{ data: PatientRecord[]; meta: PaginationMeta }>(`/patients?${query.toString()}`);
  },
  get(id: string): Promise<PatientRecord> {
    return request<PatientRecord>(`/patients/${id}`);
  },
  create(patient: CreatePatientPayload): Promise<PatientRecord> {
    return request<PatientRecord>('/patients', {
      method: 'POST',
      body: JSON.stringify(patient)
    });
  },
  update(id: string, patient: Partial<CreatePatientPayload>): Promise<PatientRecord> {
    return request<PatientRecord>(`/patients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patient)
    });
  },
  checkDuplicates(data: { name: string; mobile: string }): Promise<{ hasPotentialDuplicates: boolean; matches: any[] }> {
    return request<{ hasPotentialDuplicates: boolean; matches: any[] }>('/patients/check-duplicates', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },
  getStats(): Promise<PatientStats> {
    return request<PatientStats>('/patients/stats');
  },
  archive(id: string): Promise<{ success: boolean; message: string }> {
    return request<{ success: boolean; message: string }>(`/patients/${id}/archive`, {
      method: 'POST'
    });
  },
  export(): Promise<any[]> {
    return request<any[]>('/patients/export');
  }
};

// ==========================================
// Doctor Interfaces & API
// ==========================================
export interface DoctorRecord {
  _id: string;
  doctorCode: string;
  name: string;
  gender: string;
  mobile: string;
  email?: string;
  specializations: string[];
  qualifications: string[];
  registrationNumber: string;
  consultationFeePaise: number;
  followUpFeePaise: number;
  defaultConsultationDurationMinutes: number;
  isAcceptingPatients: boolean;
  status: 'active' | 'on_leave' | 'inactive';
}

export interface DoctorSlot {
  time: string;
  endTime: string;
  isAvailable: boolean;
  reason?: string;
}

export interface DoctorSlotsResponse {
  doctorId: string;
  date: string;
  slotDurationMinutes: number;
  slots: DoctorSlot[];
}

export interface CreateDoctorPayload {
  name: string;
  specialization: string;
  registrationNumber: string;
  qualification?: string;
  consultationFee: number;
  slotDurationMinutes?: number;
  mobile: string;
  email?: string;
}

export const doctorApi = {
  list(): Promise<DoctorRecord[]> {
    return request<DoctorRecord[]>('/doctors').then((res: any) => res.data || res);
  },
  get(id: string): Promise<DoctorRecord> {
    return request<DoctorRecord>(`/doctors/${id}`).then((res: any) => res.data || res);
  },
  create(payload: CreateDoctorPayload): Promise<DoctorRecord> {
    return request<DoctorRecord>('/doctors', { method: 'POST', body: JSON.stringify(payload) }).then((res: any) => res.data || res);
  },
  update(id: string, payload: Partial<CreateDoctorPayload> & { isAvailable?: boolean }): Promise<DoctorRecord> {
    return request<DoctorRecord>(`/doctors/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }).then((res: any) => res.data || res);
  },
  getSlots(id: string, date: string): Promise<DoctorSlotsResponse> {
    return request<DoctorSlotsResponse>(`/doctors/${id}/slots?date=${encodeURIComponent(date)}`).then((res: any) => res.data || res);
  }
};

// ==========================================
// Appointment Interfaces & API
// ==========================================
export interface AppointmentRecord {
  _id: string;
  appointmentNumber: string;
  patientId: string;
  patientName: string;
  patientMobile: string;
  doctorId: string;
  doctorName: string;
  appointmentDate: string;
  slotStart: string;
  slotEnd: string;
  startAt: string;
  durationMinutes: number;
  appointmentType: string;
  status: 'scheduled' | 'confirmed' | 'checked_in' | 'in_consultation' | 'completed' | 'cancelled' | 'no_show' | 'rescheduled';
  chiefComplaint?: string;
  notes?: string;
  isWalkIn: boolean;
  estimatedFeePaise: number;
  checkedInAt?: string;
  createdAt: string;
}

export interface CreateAppointmentPayload {
  patientId: string;
  doctorId: string;
  appointmentDate: string;
  slotStart: string;
  slotEnd?: string;
  durationMinutes?: number;
  visitType?: string;
  reason?: string;
  chiefComplaint?: string;
  notes?: string;
  estimatedFee?: number;
  isWalkIn?: boolean;
}

export interface AppointmentStats {
  date: string;
  totalToday: number;
  scheduled: number;
  confirmed: number;
  checkedIn: number;
  inConsultation: number;
  completed: number;
  cancelled: number;
  noShow: number;
}

export const appointmentApi = {
  list(params: { date?: string; doctorId?: string; status?: string; search?: string } = {}): Promise<{ data: AppointmentRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.date) query.set('date', params.date);
    if (params.doctorId) query.set('doctorId', params.doctorId);
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    return request<{ data: AppointmentRecord[]; meta: PaginationMeta }>(`/appointments?${query.toString()}`);
  },
  get(id: string): Promise<AppointmentRecord> {
    return request<AppointmentRecord>(`/appointments/${id}`);
  },
  create(payload: CreateAppointmentPayload): Promise<AppointmentRecord> {
    return request<AppointmentRecord>('/appointments', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  updateStatus(id: string, status: string, notes?: string, cancellationReason?: string): Promise<AppointmentRecord> {
    return request<AppointmentRecord>(`/appointments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes, cancellationReason })
    });
  },
  reschedule(id: string, payload: { appointmentDate: string; slotStart: string; slotEnd?: string; reason?: string }): Promise<AppointmentRecord> {
    return request<AppointmentRecord>(`/appointments/${id}/reschedule`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  checkIn(id: string): Promise<AppointmentRecord> {
    return request<AppointmentRecord>(`/appointments/${id}/check-in`, {
      method: 'POST'
    });
  },
  getStats(date?: string): Promise<AppointmentStats> {
    const q = date ? `?date=${encodeURIComponent(date)}` : '';
    return request<AppointmentStats>(`/appointments/stats${q}`);
  }
};

// ==========================================
// OPD Queue Interfaces & API
// ==========================================
export interface OpdTokenRecord {
  _id: string;
  tokenCode: string;
  tokenNumber: number;
  queueDate: string;
  patientId: string;
  patientName: string;
  patientUhid: string;
  patientAge?: number;
  patientGender?: string;
  patientMobile?: string;
  doctorId: string;
  doctorName: string;
  appointmentId?: string;
  visitType: 'appointment' | 'walk_in' | 'follow_up' | 'emergency';
  priority: 'normal' | 'senior_citizen' | 'vip' | 'urgent' | 'emergency';
  priorityRank: number;
  status: 'waiting' | 'vitals_pending' | 'vitals_done' | 'called' | 'in_consultation' | 'on_hold' | 'completed' | 'skipped' | 'cancelled';
  roomNumber?: string;
  chiefComplaint?: string;
  notes?: string;
  checkedInAt: string;
  calledAt?: string;
  consultationStartedAt?: string;
  completedAt?: string;
  callCount: number;
}

export interface CreateOpdTokenPayload {
  patientId: string;
  doctorId: string;
  appointmentId?: string;
  visitType?: string;
  priority?: string;
  roomNumber?: string;
  chiefComplaint?: string;
  notes?: string;
}

export interface OpdStats {
  date: string;
  totalTokens: number;
  waiting: number;
  called: number;
  inConsultation: number;
  onHold: number;
  completed: number;
  cancelled: number;
  avgWaitMinutes: number;
}

export interface TokenSlipData {
  tokenCode: string;
  tokenNumber: number;
  queueDate: string;
  patientName: string;
  patientUhid: string;
  patientAge?: number;
  patientGender?: string;
  doctorName: string;
  roomNumber: string;
  visitType: string;
  priority: string;
  checkedInAt: string;
  instructions: string;
}

export const opdApi = {
  list(params: { date?: string; doctorId?: string; status?: string } = {}): Promise<{ data: OpdTokenRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.date) query.set('date', params.date);
    if (params.doctorId) query.set('doctorId', params.doctorId);
    if (params.status) query.set('status', params.status);
    return request<{ data: OpdTokenRecord[]; meta: PaginationMeta }>(`/opd?${query.toString()}`);
  },
  create(payload: CreateOpdTokenPayload): Promise<OpdTokenRecord> {
    return request<OpdTokenRecord>('/opd', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  callNext(doctorId: string): Promise<OpdTokenRecord> {
    return request<OpdTokenRecord>('/opd/call-next', {
      method: 'POST',
      body: JSON.stringify({ doctorId })
    });
  },
  updateStatus(id: string, status: string, notes?: string, cancellationReason?: string): Promise<OpdTokenRecord> {
    return request<OpdTokenRecord>(`/opd/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes, cancellationReason })
    });
  },
  transfer(id: string, doctorId: string, reason?: string): Promise<OpdTokenRecord> {
    return request<OpdTokenRecord>(`/opd/${id}/transfer`, {
      method: 'POST',
      body: JSON.stringify({ doctorId, reason })
    });
  },
  getStats(date?: string): Promise<OpdStats> {
    const q = date ? `?date=${encodeURIComponent(date)}` : '';
    return request<OpdStats>(`/opd/stats${q}`);
  },
  getSlip(id: string): Promise<TokenSlipData> {
    return request<TokenSlipData>(`/opd/${id}/slip`);
  }
};

// ==========================================
// Dashboard & Auth APIs
// ==========================================
export interface DashboardMetrics {
  registeredPatients: number;
  newPatientsToday: number;
  repeatPatientsToday: number;
  appointmentsToday: number;
  waitingNow: number;
  inConsultation: number;
  completedToday: number;
  collectionsToday: number;
  outstandingDues: number;
  todayAppointments: AppointmentRecord[];
  liveQueue: OpdTokenRecord[];
  availableDoctors: DoctorRecord[];
}

export const authApi = {
  login(input: { email: string; password: string }) {
    return request<{ user: SessionUser; tokens: { accessToken: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  }
};

export const dashboardApi = {
  get(): Promise<DashboardMetrics> {
    return request<DashboardMetrics>('/dashboard');
  }
};

// ==========================================
// Phase 3: Medical History API
// ==========================================
export interface MedicalHistoryRecord {
  _id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  category: string;
  title: string;
  description?: string;
  onsetDate?: string;
  status: string;
  severity?: string;
  recordedById: string;
  recordedAt: string;
  revision: number;
  notes?: string;
  isClinicallySignificant: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMedicalHistoryPayload {
  patientId: string;
  category: string;
  title: string;
  description?: string;
  onsetDate?: string;
  status?: string;
  severity?: string;
  notes?: string;
  isClinicallySignificant?: boolean;
}

export const medicalHistoryApi = {
  list(params: { patientId: string; page?: number; limit?: number }): Promise<{ data: MedicalHistoryRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    query.set('patientId', params.patientId);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: MedicalHistoryRecord[]; meta: PaginationMeta }>(`/medical-history?${query.toString()}`);
  },
  create(payload: CreateMedicalHistoryPayload): Promise<MedicalHistoryRecord> {
    return request<MedicalHistoryRecord>('/medical-history', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  update(id: string, payload: Partial<CreateMedicalHistoryPayload>): Promise<MedicalHistoryRecord> {
    return request<MedicalHistoryRecord>(`/medical-history/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

// ==========================================
// Phase 3: External Investigations API
// ==========================================
export interface ExternalInvestigationRecord {
  _id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  consultationId?: string;
  doctorId: string;
  investigationName: string;
  reason?: string;
  priority: 'routine' | 'urgent' | 'stat';
  patientInstructions?: string;
  recommendedByDate?: string;
  status: 'recommended' | 'report_received' | 'reviewed' | 'cancelled';
  reportFileName?: string;
  reportFileUrl?: string;
  reportReceivedAt?: string;
  doctorFindings?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExternalInvestigationPayload {
  patientId: string;
  consultationId?: string;
  investigationName: string;
  reason?: string;
  priority?: 'routine' | 'urgent' | 'stat';
  patientInstructions?: string;
  recommendedByDate?: string;
}

export const externalInvestigationsApi = {
  list(params: { patientId?: string; page?: number; limit?: number } = {}): Promise<{ data: ExternalInvestigationRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.patientId) query.set('patientId', params.patientId);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: ExternalInvestigationRecord[]; meta: PaginationMeta }>(`/external-investigations?${query.toString()}`);
  },
  create(payload: CreateExternalInvestigationPayload): Promise<ExternalInvestigationRecord> {
    return request<ExternalInvestigationRecord>('/external-investigations', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  update(id: string, payload: Partial<CreateExternalInvestigationPayload> & { status?: string; doctorFindings?: string }): Promise<ExternalInvestigationRecord> {
    return request<ExternalInvestigationRecord>(`/external-investigations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

// ==========================================
// Phase 3: Procedures API
// ==========================================
export interface ProcedureRecord {
  _id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  consultationId?: string;
  doctorId: string;
  performedById?: string;
  procedureName: string;
  serviceId?: string;
  procedureDate: string;
  clinicalNotes?: string;
  consentObtained: boolean;
  consentFormId?: string;
  status: 'planned' | 'in_progress' | 'completed' | 'cancelled' | 'deferred';
  followUpInstructions?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProcedurePayload {
  patientId: string;
  consultationId?: string;
  procedureName: string;
  serviceId?: string;
  procedureDate: string;
  clinicalNotes?: string;
  consentObtained?: boolean;
  consentFormId?: string;
  status?: string;
  followUpInstructions?: string;
}

export const proceduresApi = {
  list(params: { patientId?: string; page?: number; limit?: number } = {}): Promise<{ data: ProcedureRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.patientId) query.set('patientId', params.patientId);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: ProcedureRecord[]; meta: PaginationMeta }>(`/procedures?${query.toString()}`);
  },
  create(payload: CreateProcedurePayload): Promise<ProcedureRecord> {
    return request<ProcedureRecord>('/procedures', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  update(id: string, payload: Partial<CreateProcedurePayload>): Promise<ProcedureRecord> {
    return request<ProcedureRecord>(`/procedures/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

// ==========================================
// Phase 3: Medical Certificates API
// ==========================================
export interface MedicalCertificateRecord {
  _id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  consultationId?: string;
  certificateNumber: string;
  certificateType: string;
  title: string;
  certification: string;
  issueDate: string;
  validityPeriodDays?: number;
  status: 'draft' | 'issued' | 'amended' | 'cancelled';
  signedById: string;
  signedAt: string;
  doctorRegistrationNumber?: string;
  fileUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMedicalCertificatePayload {
  patientId: string;
  consultationId?: string;
  certificateType: string;
  title: string;
  certification: string;
  validityPeriodDays?: number;
  doctorRegistrationNumber?: string;
}

export const medicalCertificatesApi = {
  list(params: { patientId?: string; page?: number; limit?: number } = {}): Promise<{ data: MedicalCertificateRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.patientId) query.set('patientId', params.patientId);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: MedicalCertificateRecord[]; meta: PaginationMeta }>(`/medical-certificates?${query.toString()}`);
  },
  create(payload: CreateMedicalCertificatePayload): Promise<MedicalCertificateRecord> {
    return request<MedicalCertificateRecord>('/medical-certificates', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  update(id: string, payload: Partial<CreateMedicalCertificatePayload> & { status?: string }): Promise<MedicalCertificateRecord> {
    return request<MedicalCertificateRecord>(`/medical-certificates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

// ==========================================
// Phase 3: Referrals API
// ==========================================
export interface ReferralRecord {
  _id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  consultationId?: string;
  referredToDoctor?: string;
  specialty?: string;
  externalFacility?: string;
  referralReason: string;
  medicalSummary?: string;
  urgency: 'routine' | 'urgent' | 'emergency';
  referralDate: string;
  instructions?: string;
  status: 'draft' | 'issued' | 'accepted' | 'completed' | 'cancelled';
  relatedDocuments: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateReferralPayload {
  patientId: string;
  consultationId?: string;
  referredToDoctor?: string;
  specialty?: string;
  externalFacility?: string;
  referralReason: string;
  medicalSummary?: string;
  urgency?: 'routine' | 'urgent' | 'emergency';
  instructions?: string;
}

export const referralsApi = {
  list(params: { patientId?: string; page?: number; limit?: number } = {}): Promise<{ data: ReferralRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.patientId) query.set('patientId', params.patientId);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: ReferralRecord[]; meta: PaginationMeta }>(`/referrals?${query.toString()}`);
  },
  create(payload: CreateReferralPayload): Promise<ReferralRecord> {
    return request<ReferralRecord>('/referrals', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  update(id: string, payload: Partial<CreateReferralPayload> & { status?: string }): Promise<ReferralRecord> {
    return request<ReferralRecord>(`/referrals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

// ==========================================
// Phase 3: Follow-up Policies API
// ==========================================
export interface FollowUpPolicyRecord {
  _id: string;
  clinicId: string;
  branchId?: string;
  doctorId?: string;
  policyName: string;
  initialConsultationFeePaise: number;
  freeFollowUpValidityDays: number;
  maxFreeFollowUps: number;
  paidFollowUpFeePaise?: number;
  reducedFollowUpFeePaise?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFollowUpPolicyPayload {
  branchId?: string;
  doctorId?: string;
  policyName: string;
  initialConsultationFeePaise: number;
  freeFollowUpValidityDays: number;
  maxFreeFollowUps: number;
  paidFollowUpFeePaise?: number;
  reducedFollowUpFeePaise?: number;
  isActive?: boolean;
}

export const followUpPoliciesApi = {
  list(params: { branchId?: string; doctorId?: string; page?: number; limit?: number } = {}): Promise<{ data: FollowUpPolicyRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.doctorId) query.set('doctorId', params.doctorId);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: FollowUpPolicyRecord[]; meta: PaginationMeta }>(`/followup-policies?${query.toString()}`);
  },
  create(payload: CreateFollowUpPolicyPayload): Promise<FollowUpPolicyRecord> {
    return request<FollowUpPolicyRecord>('/followup-policies', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  update(id: string, payload: Partial<CreateFollowUpPolicyPayload>): Promise<FollowUpPolicyRecord> {
    return request<FollowUpPolicyRecord>(`/followup-policies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

// ==========================================
// Phase 3: Prescription Templates API
// ==========================================
export interface PrescriptionTemplateRecord {
  _id: string;
  clinicId: string;
  branchId?: string;
  doctorId?: string;
  name: string;
  specialty?: string;
  templateItems: any[];
  isSharedWithClinic: boolean;
  isActive: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePrescriptionTemplatePayload {
  branchId?: string;
  name: string;
  specialty?: string;
  templateItems: any[];
  isSharedWithClinic?: boolean;
  isActive?: boolean;
}

export const prescriptionTemplatesApi = {
  list(params: { branchId?: string; doctorId?: string; page?: number; limit?: number } = {}): Promise<{ data: PrescriptionTemplateRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.doctorId) query.set('doctorId', params.doctorId);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: PrescriptionTemplateRecord[]; meta: PaginationMeta }>(`/prescription-templates?${query.toString()}`);
  },
  create(payload: CreatePrescriptionTemplatePayload): Promise<PrescriptionTemplateRecord> {
    return request<PrescriptionTemplateRecord>('/prescription-templates', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  update(id: string, payload: Partial<CreatePrescriptionTemplatePayload>): Promise<PrescriptionTemplateRecord> {
    return request<PrescriptionTemplateRecord>(`/prescription-templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

// ==========================================
// Phase 3: Doctor Favorites API
// ==========================================
export interface DoctorFavoriteRecord {
  _id: string;
  clinicId: string;
  doctorId: string;
  medicineName: string;
  genericName?: string;
  strength?: string;
  dosageForm?: string;
  route?: string;
  frequency?: string;
  defaultInstructions?: string;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDoctorFavoritePayload {
  medicineName: string;
  genericName?: string;
  strength?: string;
  dosageForm?: string;
  route?: string;
  frequency?: string;
  defaultInstructions?: string;
}

export const doctorFavoritesApi = {
  list(params: { doctorId?: string; page?: number; limit?: number } = {}): Promise<{ data: DoctorFavoriteRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.doctorId) query.set('doctorId', params.doctorId);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: DoctorFavoriteRecord[]; meta: PaginationMeta }>(`/doctor-favorites?${query.toString()}`);
  },
  create(payload: CreateDoctorFavoritePayload): Promise<DoctorFavoriteRecord> {
    return request<DoctorFavoriteRecord>('/doctor-favorites', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  update(id: string, payload: Partial<CreateDoctorFavoritePayload>): Promise<DoctorFavoriteRecord> {
    return request<DoctorFavoriteRecord>(`/doctor-favorites/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

// ==========================================
// Phase 3: Consultation Drafts API
// ==========================================
export interface ConsultationDraftRecord {
  _id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  opdTokenId?: string;
  appointmentId?: string;
  visitId?: string;
  status: 'draft' | 'autosaved' | 'submitted';
  version: number;
  chiefComplaints: any[];
  historyOfPresentIllness?: string;
  pastMedicalHistory?: string;
  examinationFindings: any[];
  diagnoses: any[];
  treatmentPlan?: string;
  patientAdvice?: string;
  prescriptionDraft: any[];
  externalInvestigations: any[];
  followUpPlan?: string;
  lastAutosavedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConsultationDraftPayload {
  patientId: string;
  doctorId: string;
  opdTokenId?: string;
  appointmentId?: string;
  visitId?: string;
  chiefComplaints: any[];
  historyOfPresentIllness?: string;
  pastMedicalHistory?: string;
  examinationFindings: any[];
  diagnoses: any[];
  treatmentPlan?: string;
  patientAdvice?: string;
  prescriptionDraft: any[];
  externalInvestigations: any[];
  followUpPlan?: string;
}

export const consultationDraftsApi = {
  list(params: { doctorId?: string; page?: number; limit?: number } = {}): Promise<{ data: ConsultationDraftRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.doctorId) query.set('doctorId', params.doctorId);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: ConsultationDraftRecord[]; meta: PaginationMeta }>(`/consultation-drafts?${query.toString()}`);
  },
  create(payload: CreateConsultationDraftPayload): Promise<ConsultationDraftRecord> {
    return request<ConsultationDraftRecord>('/consultation-drafts', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  update(id: string, payload: Partial<CreateConsultationDraftPayload> & { status?: string; version?: number }): Promise<ConsultationDraftRecord> {
    return request<ConsultationDraftRecord>(`/consultation-drafts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

// ==========================================
// Phase 4: Billing & Payments API
// ==========================================

export interface InvoiceLineItemRecord {
  _id?: string;
  itemType: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountAmount?: number;
  taxAmount?: number;
  netAmount: number;
  hsnSacCode?: string;
}

export interface InvoiceRecord {
  _id: string;
  clinicId: string;
  branchId: string;
  invoiceNumber: string;
  financialYear: string;
  invoiceType: string;
  patientId: string;
  patientUhidSnapshot: string;
  patientNameSnapshot: string;
  patientAgeSnapshot?: number;
  patientGenderSnapshot?: string;
  patientMobileSnapshot: string;
  doctorId?: string;
  doctorNameSnapshot?: string;
  billingEmployeeNameSnapshot: string;
  currency: string;
  lineItems: InvoiceLineItemRecord[];
  subtotalPaise: number;
  totalItemDiscountsPaise: number;
  invoiceLevelDiscountType: string;
  invoiceLevelDiscountValue: number;
  invoiceLevelDiscountAmountPaise: number;
  taxableTotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  taxTotalPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  paidAmountPaise: number;
  advanceAppliedPaise: number;
  outstandingAmountPaise: number;
  refundedAmountPaise: number;
  creditNoteAmountPaise: number;
  status: string;
  paymentStatus: string;
  isLocked: boolean;
  finalizedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  notes?: string;
  paymentTerms?: string;
  dueDate?: string;
  pricingRuleUsed?: string;
  printCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInvoicePayload {
  patientId: string;
  invoiceType?: string;
  financialYear?: string;
  items: Array<{
    serviceId?: string;
    itemType: string;
    description: string;
    quantity: number;
    unitPricePaise: number;
    discountType?: 'none' | 'flat' | 'percent';
    discountValue?: number;
    taxRateBps?: number;
    isTaxInclusive?: boolean;
    cgstRateBps?: number;
    sgstRateBps?: number;
    igstRateBps?: number;
    hsnSacCode?: string;
    doctorId?: string;
  }>;
  invoiceLevelDiscountType?: 'none' | 'flat' | 'percent';
  invoiceLevelDiscountValue?: number;
  roundOffPaise?: number;
  discountReason?: string;
  notes?: string;
  doctorId?: string;
  appointmentId?: string;
  opdTokenId?: string;
}

export interface CalculationResult {
  lineItems: any[];
  totals: {
    subtotalPaise: number;
    totalDiscountPaise: number;
    taxableTotalPaise: number;
    cgstTotalPaise: number;
    sgstTotalPaise: number;
    igstTotalPaise: number;
    taxTotalPaise: number;
    roundOffPaise: number;
    grandTotalPaise: number;
    paidAmountPaise: number;
    advanceAppliedPaise: number;
    balanceDuePaise: number;
  };
  amountInWords: string;
}

export interface PaymentRecord {
  _id: string;
  paymentNumber: string;
  invoiceId?: string;
  patientId: string;
  amountPaise: number;
  paymentMethod: string;
  status: string;
  paymentDate: string;
  referenceNumber?: string;
  receivedByNameSnapshot?: string;
  notes?: string;
  createdAt: string;
}

export interface SplitPaymentPayload {
  invoiceId: string;
  patientId: string;
  payments: Array<{ amount: number; method: string; transactionReference?: string; notes?: string }>;
  cashSessionId?: string;
}

export interface PendingDuePayload {
  patientId: string;
  amount: number;
  method: string;
  invoiceIds: string[];
  transactionReference?: string;
  notes?: string;
  cashSessionId?: string;
}

export interface AdvanceRecord {
  _id: string;
  advanceNumber: string;
  patientId: string;
  patientNameSnapshot: string;
  patientUhidSnapshot: string;
  amountReceivedPaise: number;
  amountAppliedPaise: number;
  balancePaise: number;
  status: string;
  receivedAt: string;
  notes?: string;
}

export interface ReceiveAdvancePayload {
  patientId: string;
  amountReceivedPaise: number;
  paymentMethod: string;
  transactionReference?: string;
  notes?: string;
}

export interface ApplyAdvancePayload {
  advanceId: string;
  invoiceId: string;
  amountAllocatedPaise: number;
}

export interface RefundRecord {
  _id: string;
  refundNumber: string;
  originalInvoiceId: string;
  patientId: string;
  patientNameSnapshot: string;
  refundAmountPaise: number;
  refundReason: string;
  refundMethod: string;
  status: string;
  requestedAt: string;
  approvedAt?: string;
  processedAt?: string;
}

export interface RequestRefundPayload {
  originalInvoiceId: string;
  originalPaymentId?: string;
  patientId: string;
  refundAmountPaise: number;
  refundReason: string;
  refundMethod: string;
}

export interface CreditNoteRecord {
  _id: string;
  creditNoteNumber: string;
  originalInvoiceId: string;
  patientId: string;
  patientNameSnapshot: string;
  creditAmountPaise: number;
  taxAdjustmentPaise: number;
  reason: string;
  status: string;
  createdAt: string;
}

export interface CreateCreditNotePayload {
  originalInvoiceId: string;
  patientId: string;
  creditAmountPaise: number;
  taxAdjustmentPaise?: number;
  reason: string;
}

export interface CashSessionRecord {
  _id: string;
  sessionNumber: string;
  cashierNameSnapshot: string;
  counterName: string;
  openedAt: string;
  closedAt?: string;
  openingCashBalancePaise: number;
  cashReceiptPaise?: number;
  cashExpensePaise?: number;
  cashRefundPaise?: number;
  expectedClosingCashPaise: number;
  actualClosingCashPaise?: number;
  discrepancyPaise?: number;
  status: string;
}

export interface OpenCashSessionPayload {
  counterName: string;
  openingCashBalancePaise: number;
  notes?: string;
}

export interface CashClosingRecord {
  _id: string;
  closingNumber: string;
  closingDate: string;
  totalCashCollectedPaise: number;
  totalCardPaise: number;
  totalUpiPaise: number;
  totalOtherPaise: number;
  totalRefundsPaise: number;
  expectedDrawerPaise: number;
  actualDrawerPaise: number;
  discrepancyPaise: number;
  status: string;
}

export interface CreateCashClosingPayload {
  cashSessionId: string;
  actualDrawerPaise: number;
  denominations: Array<{ denominationPaise: number; count: number }>;
  notes?: string;
}

export interface BillingDashboardStats {
  totalInvoices: number;
  paidInvoices: number;
  partiallyPaidInvoices: number;
  unpaidInvoices: number;
  cancelledInvoices: number;
  totalBilledPaise: number;
  totalCollectedPaise: number;
  totalDiscountPaise: number;
  totalTaxPaise: number;
  totalRefundedPaise: number;
  totalOutstandingPaise: number;
  paymentModes: Array<{ _id: string; total: number }>;
}

export interface ServiceRecord {
  _id: string;
  code: string;
  name: string;
  category: string;
  description?: string;
  basePricePaise: number;
  taxRateBps: number;
  isTaxInclusive: boolean;
  isActive: boolean;
}

export interface CreateServicePayload {
  code: string;
  name: string;
  category: string;
  description?: string;
  basePricePaise: number;
  taxRateBps?: number;
  isTaxInclusive?: boolean;
}

export interface PrintSettingRecord {
  _id: string;
  clinicId: string;
  branchId?: string;
  paperSize: string;
  orientation: string;
  marginTopMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  marginRightMm: number;
  fontFamily: string;
  fontSizePx: number;
  clinicLogoVisibility: boolean;
  logoSizeMm: number;
  logoAlignment: string;
  headerVisibility: boolean;
  footerVisibility: boolean;
  doctorNameVisibility: boolean;
  patientAgeVisibility: boolean;
  tokenVisibility: boolean;
  taxColumnVisibility: boolean;
  amountInWordsVisibility: boolean;
  signatureSectionVisibility: boolean;
  qrCodeVisibility: boolean;
  duplicateCopyLabel: boolean;
  blackAndWhiteMode: boolean;
  oxfordBlueBranding: boolean;
  preprintedLetterheadMode: boolean;
  headerSpacingForPreprintedMm: number;
  isDefault: boolean;
}

export const billingApi = {
  // Invoice calculation
  calculateInvoice(payload: CreateInvoicePayload): Promise<CalculationResult> {
    return request<CalculationResult>('/billing/calculate', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  // Invoice CRUD
  createDraftInvoice(payload: CreateInvoicePayload): Promise<InvoiceRecord> {
    return request<InvoiceRecord>('/billing/draft', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  finalizeInvoice(id: string): Promise<InvoiceRecord> {
    return request<InvoiceRecord>(`/billing/${id}/finalize`, { method: 'POST' });
  },

  cancelInvoice(id: string, reason: string): Promise<InvoiceRecord> {
    return request<InvoiceRecord>(`/billing/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  },

  listInvoices(params: {
    page?: number; limit?: number; status?: string; paymentStatus?: string;
    invoiceType?: string; doctorId?: string; patientId?: string;
    startDate?: string; endDate?: string; minAmount?: string; maxAmount?: string;
    search?: string; sortBy?: string; sortOrder?: 'asc' | 'desc';
  } = {}): Promise<{ data: InvoiceRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status) query.set('status', params.status);
    if (params.paymentStatus) query.set('paymentStatus', params.paymentStatus);
    if (params.invoiceType) query.set('invoiceType', params.invoiceType);
    if (params.doctorId) query.set('doctorId', params.doctorId);
    if (params.patientId) query.set('patientId', params.patientId);
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    if (params.minAmount) query.set('minAmount', params.minAmount);
    if (params.maxAmount) query.set('maxAmount', params.maxAmount);
    if (params.search) query.set('search', params.search);
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.sortOrder) query.set('sortOrder', params.sortOrder);
    return request<{ data: InvoiceRecord[]; meta: PaginationMeta }>(`/billing?${query.toString()}`);
  },

  getInvoice(id: string): Promise<InvoiceRecord> {
    return request<InvoiceRecord>(`/billing/${id}`);
  },

  getInvoiceHistory(id: string): Promise<any[]> {
    return request<any[]>(`/billing/${id}/history`);
  },

  getDashboardStats(params: { dateFrom?: string; dateTo?: string } = {}): Promise<BillingDashboardStats> {
    const query = new URLSearchParams();
    if (params.dateFrom) query.set('dateFrom', params.dateFrom);
    if (params.dateTo) query.set('dateTo', params.dateTo);
    return request<BillingDashboardStats>(`/billing/dashboard-stats?${query.toString()}`);
  },

  // PDF Generation
  downloadInvoicePdf(id: string): Promise<Blob> {
    const token = session.token;
    const user = session.user();
    const clinicId = user?.tenantId || '67484d720000000000000001';
    const branchId = user?.branchId || '67484d720000000000000002';
    return fetch(`${API_URL}/billing/${id}/pdf/invoice`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'x-clinic-id': clinicId,
        'x-branch-id': branchId
      }
    }).then(async (r) => {
      if (!r.ok) throw new Error('Failed to download invoice PDF');
      return r.blob();
    });
  },

  downloadPaymentReceiptPdf(id: string): Promise<Blob> {
    const token = session.token;
    const user = session.user();
    const clinicId = user?.tenantId || '67484d720000000000000001';
    const branchId = user?.branchId || '67484d720000000000000002';
    return fetch(`${API_URL}/billing/${id}/pdf/receipt`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'x-clinic-id': clinicId,
        'x-branch-id': branchId
      }
    }).then(async (r) => {
      if (!r.ok) throw new Error('Failed to download receipt PDF');
      return r.blob();
    });
  },

  // Payments
  listPayments(params: { page?: number; limit?: number } = {}): Promise<{ data: PaymentRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: PaymentRecord[]; meta: PaginationMeta }>(`/payments?${query.toString()}`);
  },

  recordPayment(payload: {
    invoiceId: string; patientId: string; amount: number; method: string;
    transactionReference?: string; notes?: string; cashSessionId?: string;
  }): Promise<PaymentRecord> {
    return request<PaymentRecord>('/payments', { method: 'POST', body: JSON.stringify(payload) });
  },

  recordSplitPayment(payload: SplitPaymentPayload): Promise<PaymentRecord> {
    return request<PaymentRecord>('/payments/split', { method: 'POST', body: JSON.stringify(payload) });
  },

  collectPendingDue(payload: PendingDuePayload): Promise<PaymentRecord> {
    return request<PaymentRecord>('/payments/pending-due', { method: 'POST', body: JSON.stringify(payload) });
  },

  // Advances
  receiveAdvance(payload: ReceiveAdvancePayload): Promise<AdvanceRecord> {
    return request<AdvanceRecord>('/payments/advance', { method: 'POST', body: JSON.stringify(payload) });
  },

  applyAdvance(payload: ApplyAdvancePayload): Promise<any> {
    return request<any>('/payments/advance/apply', { method: 'POST', body: JSON.stringify(payload) });
  },

  getAdvanceBalance(patientId: string): Promise<{ totalBalancePaise: number; advances: AdvanceRecord[] }> {
    return request(`/payments/advance/balance?patientId=${patientId}`);
  },

  listAdvances(params: { page?: number; limit?: number; patientId?: string } = {}): Promise<{ data: AdvanceRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.patientId) query.set('patientId', params.patientId);
    return request<{ data: AdvanceRecord[]; meta: PaginationMeta }>(`/payments/advances?${query.toString()}`);
  },

  // Refunds
  requestRefund(payload: RequestRefundPayload): Promise<RefundRecord> {
    return request<RefundRecord>('/payments/refund', { method: 'POST', body: JSON.stringify(payload) });
  },

  approveRefund(id: string): Promise<RefundRecord> {
    return request<RefundRecord>(`/payments/refund/${id}/approve`, { method: 'POST' });
  },

  processRefund(id: string): Promise<RefundRecord> {
    return request<RefundRecord>(`/payments/refund/${id}/process`, { method: 'POST' });
  },

  listRefunds(params: { page?: number; limit?: number } = {}): Promise<{ data: RefundRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: RefundRecord[]; meta: PaginationMeta }>(`/payments/refunds?${query.toString()}`);
  },

  // Credit Notes
  createCreditNote(payload: CreateCreditNotePayload): Promise<CreditNoteRecord> {
    return request<CreditNoteRecord>('/payments/credit-note', { method: 'POST', body: JSON.stringify(payload) });
  },

  listCreditNotes(params: { page?: number; limit?: number } = {}): Promise<{ data: CreditNoteRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: CreditNoteRecord[]; meta: PaginationMeta }>(`/payments/credit-notes?${query.toString()}`);
  },

  // Cash Management
  openCashSession(payload: OpenCashSessionPayload): Promise<CashSessionRecord> {
    return request<CashSessionRecord>('/payments/cash-session/open', { method: 'POST', body: JSON.stringify(payload) });
  },

  recordCashMovement(payload: {
    cashSessionId: string; movementType: string; amountPaise: number;
    paymentMethod: string; referenceType: string; referenceId: string;
    referenceNumber?: string; transactionReference?: string; notes?: string;
  }): Promise<any> {
    return request<any>('/payments/cash-movement', { method: 'POST', body: JSON.stringify(payload) });
  },

  closeCashSession(id: string, actualClosingCashPaise: number): Promise<CashSessionRecord> {
    return request<CashSessionRecord>(`/payments/cash-session/${id}/close`, {
      method: 'POST',
      body: JSON.stringify({ actualClosingCashPaise })
    });
  },

  listCashSessions(params: { cashSessionId?: string } = {}): Promise<CashSessionRecord[]> {
    const query = new URLSearchParams();
    if (params.cashSessionId) query.set('cashSessionId', params.cashSessionId);
    return request<CashSessionRecord[]>(`/payments/cash-sessions?${query.toString()}`);
  },

  createCashClosing(payload: CreateCashClosingPayload): Promise<CashClosingRecord> {
    return request<CashClosingRecord>('/payments/cash-closing', { method: 'POST', body: JSON.stringify(payload) });
  },

  listCashClosings(params: { page?: number; limit?: number } = {}): Promise<{ data: CashClosingRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ data: CashClosingRecord[]; meta: PaginationMeta }>(`/payments/cash-closings?${query.toString()}`);
  },

  approveCashVariance(id: string): Promise<CashClosingRecord> {
    return request<CashClosingRecord>(`/payments/cash-closing/${id}/approve-variance`, { method: 'POST' });
  },

  // Services
  listServices(params: { page?: number; limit?: number; search?: string; category?: string } = {}): Promise<{ data: ServiceRecord[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.search) query.set('search', params.search);
    if (params.category) query.set('category', params.category);
    return request<{ data: ServiceRecord[]; meta: PaginationMeta }>(`/services?${query.toString()}`);
  },

  createService(payload: CreateServicePayload): Promise<ServiceRecord> {
    return request<ServiceRecord>('/services', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateService(id: string, payload: Partial<CreateServicePayload> & { isActive?: boolean }): Promise<ServiceRecord> {
    return request<ServiceRecord>(`/services/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },

  // Users Management
  listUsers(params: { page?: number; limit?: number; search?: string; role?: string; isActive?: boolean } = {}): Promise<{ data: any[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.search) query.set('search', params.search);
    if (params.role) query.set('role', params.role);
    if (params.isActive !== undefined) query.set('isActive', String(params.isActive));
    return request<any>(`/users?${query.toString()}`).then((res) => ({
      data: res.data || res.items || res,
      meta: res.meta || { page: 1, limit: 20, total: 0, totalPages: 1, hasNextPage: false, hasPrevPage: false }
    }));
  },

  createUser(payload: { name: string; email: string; mobile: string; role: string; password?: string; branchId?: string; branchIds?: string[] }): Promise<any> {
    return request<any>('/users', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateUser(id: string, payload: { name?: string; mobile?: string; role?: string; branchId?: string; branchIds?: string[]; isActive?: boolean }): Promise<any> {
    return request<any>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },

  deactivateUser(id: string): Promise<any> {
    return request<any>(`/users/${id}/deactivate`, { method: 'PATCH' });
  },

  activateUser(id: string): Promise<any> {
    return request<any>(`/users/${id}/activate`, { method: 'PATCH' });
  },

  // ==========================================
  // Finance & Accounting APIs (Phase 7)
  // ==========================================
  getFinanceDashboard(params: { range?: string; branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.range) query.set('range', params.range);
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/accounts/finance-dashboard?${query.toString()}`);
  },

  getPendingDues(branchId?: string): Promise<any> {
    const query = new URLSearchParams();
    if (branchId) query.set('branchId', branchId);
    return request<any>(`/billing/pending-dues?${query.toString()}`);
  },

  getCashbook(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/accounts/cashbook?${query.toString()}`);
  },

  getBankbook(params: { bankAccountId?: string; branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.bankAccountId) query.set('bankAccountId', params.bankAccountId);
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/accounts/bankbook?${query.toString()}`);
  },

  getAccountLedger(accountId: string, params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/accounts/ledger/${accountId}?${query.toString()}`);
  },

  getChartOfAccounts(): Promise<any[]> {
    return request<any[]>('/accounts/chart');
  },

  seedChartOfAccounts(): Promise<any> {
    return request<any>('/accounts/seed', { method: 'POST' });
  },

  createAccount(payload: any): Promise<any> {
    return request<any>('/accounts', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateAccount(id: string, payload: any): Promise<any> {
    return request<any>(`/accounts/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },

  listJournalEntries(params: { page?: number; limit?: number; voucherType?: string; sourceModule?: string; branchId?: string; fromDate?: string; toDate?: string; search?: string } = {}): Promise<{ data: any[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.voucherType) query.set('voucherType', params.voucherType);
    if (params.sourceModule) query.set('sourceModule', params.sourceModule);
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    if (params.search) query.set('search', params.search);
    return request<{ data: any[]; meta: PaginationMeta }>(`/accounts/journal?${query.toString()}`);
  },

  postJournalEntry(payload: any): Promise<any> {
    return request<any>('/accounts/journal', { method: 'POST', body: JSON.stringify(payload) });
  },

  reverseJournalEntry(id: string, reason: string): Promise<any> {
    return request<any>(`/accounts/journal/${id}/reverse`, { method: 'POST', body: JSON.stringify({ reason }) });
  },

  createVoucher(payload: any): Promise<any> {
    return request<any>('/accounts/voucher', { method: 'POST', body: JSON.stringify(payload) });
  },

  getTrialBalance(asOfDate?: string, branchId?: string): Promise<any> {
    const query = new URLSearchParams();
    if (asOfDate) query.set('asOfDate', asOfDate);
    if (branchId) query.set('branchId', branchId);
    return request<any>(`/accounts/trial-balance?${query.toString()}`);
  },

  getProfitAndLoss(fromDate?: string, toDate?: string, branchId?: string): Promise<any> {
    const query = new URLSearchParams();
    if (fromDate) query.set('fromDate', fromDate);
    if (toDate) query.set('toDate', toDate);
    if (branchId) query.set('branchId', branchId);
    return request<any>(`/accounts/profit-loss?${query.toString()}`);
  },

  getBalanceSheet(asOfDate?: string, branchId?: string): Promise<any> {
    const query = new URLSearchParams();
    if (asOfDate) query.set('asOfDate', asOfDate);
    if (branchId) query.set('branchId', branchId);
    return request<any>(`/accounts/balance-sheet?${query.toString()}`);
  },

  listFinancialPeriods(): Promise<any[]> {
    return request<any[]>('/accounts/periods');
  },

  createFinancialPeriod(payload: any): Promise<any> {
    return request<any>('/accounts/periods', { method: 'POST', body: JSON.stringify(payload) });
  },

  closeFinancialPeriod(id: string, status: 'soft_closed' | 'locked'): Promise<any> {
    return request<any>(`/accounts/periods/${id}/close`, { method: 'PATCH', body: JSON.stringify({ status }) });
  },

  listReconciliations(branchId?: string): Promise<any[]> {
    const query = new URLSearchParams();
    if (branchId) query.set('branchId', branchId);
    return request<any[]>(`/accounts/reconciliations?${query.toString()}`);
  },

  createReconciliation(payload: any): Promise<any> {
    return request<any>('/accounts/reconciliations', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateReconciliation(id: string, payload: any): Promise<any> {
    return request<any>(`/accounts/reconciliations/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },

  // Expenses
  listExpenses(params: { page?: number; limit?: number; categoryId?: string; status?: string; paymentMethod?: string; branchId?: string; fromDate?: string; toDate?: string; search?: string } = {}): Promise<{ data: any[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.categoryId) query.set('categoryId', params.categoryId);
    if (params.status) query.set('status', params.status);
    if (params.paymentMethod) query.set('paymentMethod', params.paymentMethod);
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    if (params.search) query.set('search', params.search);
    return request<{ data: any[]; meta: PaginationMeta }>(`/expenses?${query.toString()}`);
  },

  getExpense(id: string): Promise<any> {
    return request<any>(`/expenses/${id}`);
  },

  createExpense(payload: any): Promise<any> {
    return request<any>('/expenses', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateExpense(id: string, payload: any): Promise<any> {
    return request<any>(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },

  approveExpense(id: string): Promise<any> {
    return request<any>(`/expenses/${id}/approve`, { method: 'PATCH' });
  },

  rejectExpense(id: string, reason: string): Promise<any> {
    return request<any>(`/expenses/${id}/reject`, { method: 'PATCH', body: JSON.stringify({ reason }) });
  },

  listExpenseCategories(): Promise<any[]> {
    return request<any[]>('/expenses/categories');
  },

  createExpenseCategory(payload: any): Promise<any> {
    return request<any>('/expenses/categories', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateExpenseCategory(id: string, payload: any): Promise<any> {
    return request<any>(`/expenses/categories/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },

  recordExpensePayment(id: string, payload: { paymentMethod: string; paymentReference?: string; notes?: string }): Promise<any> {
    return request<any>(`/expenses/${id}/pay`, { method: 'PATCH', body: JSON.stringify(payload) });
  },

  cancelExpense(id: string, reason: string): Promise<any> {
    return request<any>(`/expenses/${id}/cancel`, { method: 'PATCH', body: JSON.stringify({ reason }) });
  },

  listRecurringReminders(params: { branchId?: string } = {}): Promise<any[]> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    return request<any[]>(`/expenses/recurring?${query.toString()}`);
  },

  createRecurringReminder(payload: any): Promise<any> {
    return request<any>('/expenses/recurring', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateRecurringReminder(id: string, payload: any): Promise<any> {
    return request<any>(`/expenses/recurring/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },

  deleteRecurringReminder(id: string): Promise<any> {
    return request<any>(`/expenses/recurring/${id}`, { method: 'DELETE' });
  },

  getDueRecurringReminders(): Promise<any[]> {
    return request<any[]>('/expenses/recurring/due');
  },

  getNotifications(): Promise<any[]> {
    return request<{ success: boolean; data: any[] }>('/notifications').then((res) => res.data || []);
  },

  markNotificationRead(id: string): Promise<any> {
    return request<any>(`/notifications/${id}/read`, { method: 'PATCH' });
  },

  getExpenseStats(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/expenses/stats?${query.toString()}`);
  },

  // Business Reports
  getBusinessOverviewReport(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/reports/business-overview?${query.toString()}`);
  },

  getPatientReport(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/reports/patients?${query.toString()}`);
  },

  getAppointmentReport(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/reports/appointments?${query.toString()}`);
  },

  getDoctorReport(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/reports/doctors?${query.toString()}`);
  },

  getBillingReport(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/reports/billing?${query.toString()}`);
  },

  getPharmacyReport(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/reports/pharmacy?${query.toString()}`);
  },

  getInventoryReport(branchId?: string): Promise<any> {
    const query = new URLSearchParams();
    if (branchId) query.set('branchId', branchId);
    return request<any>(`/reports/inventory?${query.toString()}`);
  },

  getHrPayrollReport(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/reports/hr-payroll?${query.toString()}`);
  },

  getFinancialStatementsReport(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/reports/financial?${query.toString()}`);
  },

  getGstReport(params: { branchId?: string; fromDate?: string; toDate?: string } = {}): Promise<any> {
    const query = new URLSearchParams();
    if (params.branchId) query.set('branchId', params.branchId);
    if (params.fromDate) query.set('fromDate', params.fromDate);
    if (params.toDate) query.set('toDate', params.toDate);
    return request<any>(`/reports/gst?${query.toString()}`);
  },

  getAuditLogs(params: { page?: number; limit?: number; module?: string } = {}): Promise<{ data: any[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.module) query.set('module', params.module);
    return request<any>(`/audit-logs?${query.toString()}`).then((res) => ({
      data: res.data || res.items || res,
      meta: res.meta || { page: 1, limit: 50, total: 0, totalPages: 1, hasNextPage: false, hasPrevPage: false }
    }));
  },

  getSettings(): Promise<any> {
    return request<any>('/settings').then((res) => res.data || res);
  },

  updateSettings(payload: any): Promise<any> {
    return request<any>('/settings', { method: 'PATCH', body: JSON.stringify(payload) });
  }
};

export const api = billingApi;
export default billingApi;
