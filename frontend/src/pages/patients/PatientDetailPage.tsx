import * as React from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarPlus,
  Edit3,
  FileCheck2,
  FileText,
  HeartPulse,
  MapPin,
  Phone,
  Receipt,
  Stethoscope,
  UserCheck
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import type { IAppointment, IInvoice, IPatient, IPrescription } from '@clinic-os/shared-types';
import { apiGet, apiGetPaginated } from '@/lib/api';
import { calculateAgeLabel, formatDate, formatDateTime, formatMoney, formatPhone } from '@/lib/formatters';
import { EmptyState } from '@/components/layout/EmptyState';
import { LoadingPage } from '@/components/layout/LoadingPage';
import { PageHeader } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface VitalsEntry {
  _id: string;
  recordedAt?: string;
  createdAt?: string;
  temperature?: number;
  temperatureUnit?: string;
  bpSystolic?: number;
  bpDiastolic?: number;
  pulse?: number;
  respiratoryRate?: number;
  spo2?: number;
  weight?: number;
  height?: number;
  bmi?: number;
  notes?: string;
}

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = React.useState('overview');

  const { data: patient, isLoading, isError } = useQuery({
    queryKey: ['patient-detail', id],
    queryFn: () => apiGet<IPatient>(`/patients/${id}`),
    enabled: Boolean(id)
  });

  const { data: visitsData } = useQuery({
    queryKey: ['patient-visits', id],
    queryFn: () => apiGetPaginated<IAppointment>('/appointments', { params: { patientId: id, limit: 20 } }),
    enabled: Boolean(id)
  });

  const { data: vitalsData } = useQuery({
    queryKey: ['patient-vitals', id],
    queryFn: () => apiGetPaginated<VitalsEntry>('/vitals', { params: { patientId: id, limit: 20 } }),
    enabled: Boolean(id),
    retry: 0
  });

  const { data: prescriptionsData } = useQuery({
    queryKey: ['patient-prescriptions', id],
    queryFn: () => apiGetPaginated<IPrescription>('/prescriptions', { params: { patientId: id, limit: 20 } }),
    enabled: Boolean(id),
    retry: 0
  });

  const { data: invoicesData } = useQuery({
    queryKey: ['patient-billing', id],
    queryFn: () => apiGetPaginated<IInvoice>('/billing', { params: { patientId: id, limit: 20 } }),
    enabled: Boolean(id),
    retry: 0
  });

  if (isLoading) {
    return <LoadingPage label="Loading patient clinical chart..." />;
  }

  if (isError || !patient) {
    return (
      <EmptyState
        title="Patient record not found"
        description="The requested patient profile could not be loaded or belongs to another branch."
        action={<Button onClick={() => navigate('/patients')}>Back to Patients</Button>}
      />
    );
  }

  const visits = visitsData?.items ?? [];
  const vitals = vitalsData?.items ?? [];
  const prescriptions = prescriptionsData?.items ?? [];
  const invoices = invoicesData?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={patient.name}
        description={`UHID: ${patient.uhid} · Registered ${formatDate(patient.createdAt)}`}
        badge={
          <Badge variant={patient.status === 'active' ? 'success' : 'muted'} dot>
            {patient.status}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<Edit3 className="h-4 w-4" />}
              onClick={() => navigate(`/patients/${patient._id}/edit`)}
            >
              Edit Profile
            </Button>
            <Button
              variant="secondary"
              leftIcon={<CalendarPlus className="h-4 w-4" />}
              onClick={() => navigate(`/appointments/new?patientId=${patient._id}`)}
            >
              Book Appointment
            </Button>
            <Button
              leftIcon={<Stethoscope className="h-4 w-4" />}
              onClick={() => navigate(`/consultations?patientId=${patient._id}`)}
            >
              Start Consultation
            </Button>
          </div>
        }
      />

      {/* Profile Hero Banner */}
      <Card>
        <CardContent className="flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={patient.name} size="xl" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-lg font-bold text-oxford-900">{patient.name}</h2>
                <Badge variant="primary">{patient.uhid}</Badge>
                {patient.bloodGroup ? <Badge variant="outline">{patient.bloodGroup}</Badge> : null}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                <span>
                  {patient.gender} · {calculateAgeLabel(patient.dateOfBirth, patient.age, patient.ageUnit)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-ink-subtle" />
                  {formatPhone(patient.mobile)}
                </span>
                {patient.city ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-ink-subtle" />
                    {patient.city}{patient.state ? `, ${patient.state}` : ''}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-border-subtle pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <div>
              <p className="text-[11px] text-ink-muted">Total Visits</p>
              <p className="font-heading text-lg font-bold text-oxford-900">
                {patient.totalVisits ?? visits.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">Prescriptions</p>
              <p className="font-heading text-lg font-bold text-oxford-900">
                {prescriptions.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">Invoices</p>
              <p className="font-heading text-lg font-bold text-oxford-900">{invoices.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {patient.allergies && patient.allergies.length > 0 ? (
        <Alert variant="warning" title="Known Allergies">
          <div className="mt-1 flex flex-wrap gap-1.5">
            {patient.allergies.map((allergy) => (
              <Badge key={allergy} variant="warning">
                <AlertTriangle className="h-3 w-3" />
                {allergy}
              </Badge>
            ))}
          </div>
        </Alert>
      ) : null}

      <Tabs value={activeTab} onValueChange={setActiveTab} variant="underline">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="visits">Visits ({visits.length})</TabsTrigger>
          <TabsTrigger value="vitals">Vitals ({vitals.length})</TabsTrigger>
          <TabsTrigger value="prescriptions">Prescriptions ({prescriptions.length})</TabsTrigger>
          <TabsTrigger value="billing">Billing ({invoices.length})</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Demographics & Address</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-[13px]">
                <div>
                  <p className="text-xs text-ink-muted">Full Name</p>
                  <p className="font-semibold text-oxford-900">{patient.name}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">Date of Birth</p>
                  <p className="font-semibold text-oxford-900">
                    {formatDate(patient.dateOfBirth)} ({calculateAgeLabel(patient.dateOfBirth, patient.age, patient.ageUnit)})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">Primary Mobile</p>
                  <p className="font-semibold text-oxford-900">{formatPhone(patient.mobile)}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">Email</p>
                  <p className="font-semibold text-oxford-900">{patient.email || '—'}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-ink-muted">Address</p>
                  <p className="font-medium text-oxford-800">
                    {[patient.address, patient.city, patient.state, patient.postalCode]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">Guardian</p>
                  <p className="font-medium text-oxford-800">
                    {patient.guardianName
                      ? `${patient.guardianName}${patient.guardianRelation ? ` (${patient.guardianRelation})` : ''}`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">Emergency Contact</p>
                  <p className="font-medium text-oxford-800">
                    {patient.emergencyContact?.name
                      ? `${patient.emergencyContact.name} · ${formatPhone(patient.emergencyContact.mobile)}`
                      : '—'}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Clinical Summary</CardTitle>
                <CardDescription>Chronic conditions & registration notes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-oxford-800">Medical Conditions</p>
                  {patient.medicalConditions && patient.medicalConditions.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {patient.medicalConditions.map((cond) => (
                        <Badge key={cond} variant="secondary">
                          {cond}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-ink-muted">None documented</p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-oxford-800">Consents</p>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-ink-muted">
                    <UserCheck className="h-4 w-4 text-emerald-600" />
                    <span>
                      {(patient as any).consents?.length
                        ? `${(patient as any).consents.length} consent(s) recorded`
                        : 'Standard outpatient treatment consent'}
                    </span>
                  </div>
                </div>

                {patient.notes ? (
                  <div>
                    <p className="text-xs font-semibold text-oxford-800">Notes</p>
                    <p className="mt-1 rounded-[9px] bg-ice-50 p-3 text-xs text-ink-secondary">
                      {patient.notes}
                    </p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="visits">
          {visits.length === 0 ? (
            <EmptyState
              compact
              icon={<Activity className="h-5 w-5" />}
              title="No visits recorded yet"
              description="Book an appointment or check the patient into the OPD queue to begin tracking visits."
              action={
                <Button onClick={() => navigate(`/appointments/new?patientId=${patient._id}`)}>
                  Book Appointment
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {visits.map((visit) => (
                <Card key={visit._id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <p className="text-sm font-semibold text-oxford-900">
                        {visit.appointmentNumber} · {((visit as any).visitType || (visit as any).appointmentType || 'consultation').replace(/_/g, ' ')}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {formatDate((visit as any).appointmentDate ?? (visit as any).scheduledAt ?? (visit as any).createdAt)} · {visit.slotStart || 'Walk-in'}
                        {visit.chiefComplaint ? ` · ${visit.chiefComplaint}` : ''}
                      </p>
                    </div>
                    <Badge variant={visit.status === 'completed' ? 'success' : 'secondary'}>
                      {visit.status.replace(/_/g, ' ')}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="vitals">
          {vitals.length === 0 ? (
            <EmptyState
              compact
              icon={<HeartPulse className="h-5 w-5" />}
              title="No vitals recorded"
              description="Nursing vitals (BP, pulse, temperature, SpO₂, weight) captured during triage appear here."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {vitals.map((v) => (
                <Card key={v._id}>
                  <CardHeader className="py-3">
                    <CardTitle className="text-xs text-ink-muted">
                      Recorded {formatDateTime(v.recordedAt ?? v.createdAt)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <p className="text-ink-subtle">BP</p>
                      <p className="font-semibold text-oxford-900">
                        {v.bpSystolic && v.bpDiastolic ? `${v.bpSystolic}/${v.bpDiastolic} mmHg` : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-ink-subtle">Pulse / SpO₂</p>
                      <p className="font-semibold text-oxford-900">
                        {v.pulse ?? '—'} bpm · {v.spo2 ?? '—'}%
                      </p>
                    </div>
                    <div>
                      <p className="text-ink-subtle">Temp / Weight</p>
                      <p className="font-semibold text-oxford-900">
                        {v.temperature ? `${v.temperature}°${v.temperatureUnit ?? 'F'}` : '—'} ·{' '}
                        {v.weight ? `${v.weight} kg` : '—'}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="prescriptions">
          {prescriptions.length === 0 ? (
            <EmptyState
              compact
              icon={<FileCheck2 className="h-5 w-5" />}
              title="No prescriptions issued"
              description="Digital prescriptions issued from doctor consultations are archived here."
            />
          ) : (
            <div className="space-y-3">
              {prescriptions.map((rx) => (
                <Card key={rx._id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <p className="text-sm font-semibold text-oxford-900">
                        {rx.prescriptionNumber || 'Rx'} · {rx.items?.length ?? 0} medicine(s)
                      </p>
                      <p className="text-xs text-ink-muted">
                        Issued {formatDate((rx as any).issuedAt ?? rx.createdAt)} · {(rx as any).notes || (rx as any).instructions || 'Standard regimen'}
                      </p>
                    </div>
                    <Badge variant="secondary">{rx.status}</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="billing">
          {invoices.length === 0 ? (
            <EmptyState
              compact
              icon={<Receipt className="h-5 w-5" />}
              title="No invoices generated"
              description="Consultation, procedure, and pharmacy invoices for this patient appear here."
              action={
                <Button onClick={() => navigate(`/billing/new?patientId=${patient._id}`)}>
                  Create Invoice
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {invoices.map((inv) => {
                const total = (inv as any).totalAmountPaise ? (inv as any).totalAmountPaise / 100 : ((inv as any).totalAmount ?? 0);
                return (
                  <Card key={inv._id}>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <p className="text-sm font-semibold text-oxford-900">
                          {inv.invoiceNumber || inv._id}
                        </p>
                        <p className="text-xs text-ink-muted">
                          Date: {formatDate((inv as any).issuedAt ?? inv.createdAt)} · Total: {formatMoney(total)}
                        </p>
                      </div>
                      <Badge variant={inv.status === 'paid' ? 'success' : 'warning'}>
                        {inv.status.replace(/_/g, ' ')}
                      </Badge>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="documents">
          <EmptyState
            compact
            icon={<FileText className="h-5 w-5" />}
            title="Patient Documents Vault"
            description="External prescriptions, insurance cards, referral letters, and signed consent scans are stored securely here."
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
