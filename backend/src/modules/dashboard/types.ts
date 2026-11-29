export interface DashboardSnapshotDocument {
  snapshotDate: string;
  summary: any;
}

export interface DashboardOverviewResponse {
  registeredPatients: number;
  newPatientsToday: number;
  repeatPatientsToday: number;
  appointmentsToday: number;
  waitingNow: number;
  inConsultation: number;
  completedToday: number;
  collectionsToday: number;
  outstandingDues: number;
  todayAppointments: any[];
  liveQueue: any[];
  availableDoctors: any[];
}
