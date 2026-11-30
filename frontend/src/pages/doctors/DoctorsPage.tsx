import * as React from 'react';
import {useAuth} from '@/hooks/useAuth';
import {PERMISSIONS} from '@clinic-os/permissions';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Stethoscope,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Phone,
  Mail,
  Edit2,
  Award,
  IndianRupee,
  UserCheck
} from 'lucide-react';
import { doctorApi, type DoctorRecord, type CreateDoctorPayload } from '@/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { formatPaise } from '@/utils/formatters';

export default function DoctorsPage() {
  const {can}=useAuth();const canWrite=can(PERMISSIONS.DOCTORS_WRITE);
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState('');
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingDoctor, setEditingDoctor] = React.useState<DoctorRecord | null>(null);

  // Form State
  const [name, setName] = React.useState('');
  const [specialization, setSpecialization] = React.useState('');
  const [registrationNumber, setRegistrationNumber] = React.useState('');
  const [qualification, setQualification] = React.useState('');
  const [consultationFee, setConsultationFee] = React.useState<number | ''>(500);
  const [slotDurationMinutes, setSlotDurationMinutes] = React.useState<number>(15);
  const [mobile, setMobile] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState('');

  const { data: doctors = [], isLoading,isError,error,refetch } = useQuery({
    queryKey: ['doctors-list'],
    queryFn: () => doctorApi.list()
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      setErrorMessage('');
      const payload: CreateDoctorPayload = {
        name: name.trim(),
        specialization: specialization.trim(),
        registrationNumber: registrationNumber.trim(),
        qualification: qualification.trim() || undefined,
        consultationFee: Number(consultationFee) || 0,
        slotDurationMinutes: Number(slotDurationMinutes) || 15,
        mobile: mobile.trim(),
        email: email.trim() || undefined
      };

      if (editingDoctor) {
        return doctorApi.update(editingDoctor._id, payload);
      } else {
        return doctorApi.create(payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctors-list'] });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to save doctor');
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (doc: DoctorRecord) => {
      const newStatus = doc.status === 'active' ? 'inactive' : 'active';
      return doctorApi.update(doc._id, { isAvailable: newStatus === 'active' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctors-list'] });
    }
  });

  const resetForm = () => {
    setEditingDoctor(null);
    setName('');
    setSpecialization('');
    setRegistrationNumber('');
    setQualification('');
    setConsultationFee(500);
    setSlotDurationMinutes(15);
    setMobile('');
    setEmail('');
    setErrorMessage('');
  };

  const openAddModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (doc: DoctorRecord) => {
    setEditingDoctor(doc);
    setName(doc.name);
    setSpecialization(doc.specializations?.[0] || '');
    setRegistrationNumber(doc.registrationNumber || '');
    setQualification(doc.qualifications?.[0] || '');
    setConsultationFee(doc.consultationFeePaise ? Math.round(doc.consultationFeePaise / 100) : 500);
    setSlotDurationMinutes(doc.defaultConsultationDurationMinutes || 15);
    setMobile(doc.mobile || '');
    setEmail(doc.email || '');
    setErrorMessage('');
    setIsModalOpen(true);
  };

  const filteredDoctors = doctors.filter((doc) => {
    const q = search.toLowerCase();
    return (
      doc.name.toLowerCase().includes(q) ||
      doc.specializations?.some((s) => s.toLowerCase().includes(q)) ||
      doc.registrationNumber?.toLowerCase().includes(q) ||
      doc.mobile?.includes(q)
    );
  });

  const totalDoctors = doctors.length;
  const activeDoctors = doctors.filter((d) => d.status === 'active').length;
  const avgFee = totalDoctors > 0
    ? Math.round(doctors.reduce((sum, d) => sum + (d.consultationFeePaise || 0), 0) / totalDoctors / 100)
    : 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Doctors Master"
        description="Manage clinic physicians, specializations, consultation charges, and clinical availability"
        actions={canWrite?
          <Button
            onClick={openAddModal}
            className="bg-primary hover:bg-primary-hover text-white shadow-sm flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Doctor
          </Button>:undefined
        }
      />
      {isError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error.message} <button className="underline" onClick={()=>void refetch()}>Retry</button></p>}
      {toggleStatusMutation.isError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{toggleStatusMutation.error.message}</p>}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-semibold">
              <Stethoscope className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Total Doctors</p>
              <h3 className="text-2xl font-bold text-ink">{totalDoctors}</h3>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-success/10 text-success flex items-center justify-center font-semibold">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Active for Practice</p>
              <h3 className="text-2xl font-bold text-success">{activeDoctors}</h3>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center font-semibold">
              <IndianRupee className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted uppercase tracking-wider">Avg Consultation Fee</p>
              <h3 className="text-2xl font-bold text-ink">₹{avgFee}</h3>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctors by name, specialty, reg number or mobile..."
            className="pl-9 bg-background border-border"
          />
        </div>
      </div>

      {/* Doctors Table */}
      <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-background text-ink-muted border-b border-border text-xs uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Doctor</th>
                <th className="py-3 px-4">Specialization</th>
                <th className="py-3 px-4">Reg No.</th>
                <th className="py-3 px-4">Consultation Fee</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-ink-muted">
                    Loading doctors...
                  </td>
                </tr>
              ) : filteredDoctors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-ink-muted">
                    <Stethoscope className="w-10 h-10 mx-auto text-ink-muted/40 mb-3" />
                    <p className="font-medium text-ink">No doctors found</p>
                    <p className="text-xs mt-1">Register a doctor to start scheduling consultations and billing.</p>
                  </td>
                </tr>
              ) : (
                filteredDoctors.map((doc) => (
                  <tr key={doc._id} className="hover:bg-ice-50/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-ink flex items-center gap-2">
                        {doc.name}
                        {doc.qualifications?.[0] && (
                          <span className="text-xs text-ink-muted font-normal">
                            ({doc.qualifications[0]})
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-ink-muted font-mono">{doc.doctorCode}</div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-ink">
                      {doc.specializations?.[0] || 'General Practice'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-ink">
                      {doc.registrationNumber || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-ink">
                      ₹{doc.consultationFeePaise ? Math.round(doc.consultationFeePaise / 100) : 0}
                    </td>
                    <td className="py-3.5 px-4 text-xs space-y-0.5">
                      <div className="flex items-center gap-1.5 text-ink">
                        <Phone className="w-3.5 h-3.5 text-ink-muted" />
                        {doc.mobile}
                      </div>
                      {doc.email && (
                        <div className="flex items-center gap-1.5 text-ink-muted">
                          <Mail className="w-3.5 h-3.5 text-ink-muted" />
                          {doc.email}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={doc.status === 'active' ? 'success' : 'outline'}
                        className={canWrite?'cursor-pointer select-none':''}
                        role={canWrite?'button':undefined} tabIndex={canWrite?0:undefined} aria-disabled={!canWrite||toggleStatusMutation.isPending}
                        onKeyDown={e=>{if(canWrite&&!toggleStatusMutation.isPending&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggleStatusMutation.mutate(doc);}}}
                        onClick={() => {if(canWrite&&!toggleStatusMutation.isPending)toggleStatusMutation.mutate(doc);}}
                      >
                        {doc.status === 'active' ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!canWrite} onClick={() => openEditModal(doc)}
                        className="text-primary hover:text-primary-hover hover:bg-accent"
                      >
                        <Edit2 className="w-3.5 h-3.5 mr-1" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Doctor Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>{editingDoctor ? 'Edit Doctor' : 'Register New Doctor'}</DialogTitle>
            <DialogDescription>
              {editingDoctor
                ? 'Update doctor clinical profile and fee configuration.'
                : 'Enter doctor details to enable appointment booking and fee billing.'}
            </DialogDescription>
          </DialogHeader>

          {errorMessage && (
            <div className="p-3 bg-danger/10 border border-danger/20 text-danger rounded-lg text-sm">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-ink">Doctor Full Name *</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Dr. Rajesh Sharma"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Specialization *</label>
              <Input
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="e.g. Cardiologist, General Physician"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Reg. Number (MCI/State) *</label>
              <Input
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                placeholder="e.g. MCI-2015-8849"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Qualifications</label>
              <Input
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                placeholder="e.g. MBBS, MD (Medicine)"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Consultation Fee (₹) *</label>
              <Input
                type="number"
                min="0"
                value={consultationFee}
                onChange={(e) => setConsultationFee(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Mobile Number *</label>
              <Input
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="e.g. 9876543210"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Email Address</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doctor@clinic.com"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!name || !specialization || !registrationNumber || !mobile || saveMutation.isPending}
              className="bg-primary hover:bg-primary-hover text-white"
            >
              {saveMutation.isPending ? 'Saving...' : editingDoctor ? 'Update Doctor' : 'Save Doctor'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
