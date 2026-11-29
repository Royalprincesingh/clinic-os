import * as React from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Save } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AGE_UNITS,
  BLOOD_GROUPS,
  GENDERS,
  type AgeUnit,
  type BloodGroup,
  type Gender,
  type IPatient
} from '@clinic-os/shared-types';
import { apiGet, apiPatch, apiPost, extractErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';

interface PatientFormValues {
  name: string;
  mobile: string;
  alternateMobile: string;
  gender: Gender;
  age: string;
  ageUnit: AgeUnit;
  dateOfBirth: string;
  email: string;
  bloodGroup: BloodGroup | '';
  occupation: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  guardianName: string;
  guardianRelation: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyMobile: string;
  allergiesText: string;
  medicalConditionsText: string;
  referralSource: string;
  notes: string;
  consentTreatment: boolean;
  consentCommunication: boolean;
}

export default function PatientFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [duplicates, setDuplicates] = React.useState<IPatient[]>([]);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const { data: existingPatient } = useQuery({
    queryKey: ['patient-edit', id],
    queryFn: () => apiGet<IPatient>(`/patients/${id}`),
    enabled: isEditing
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<PatientFormValues>({
    defaultValues: {
      name: '',
      mobile: '',
      alternateMobile: '',
      gender: 'Female',
      age: '',
      ageUnit: 'years',
      dateOfBirth: '',
      email: '',
      bloodGroup: '',
      occupation: '',
      address: '',
      city: '',
      state: '',
      postalCode: '',
      guardianName: '',
      guardianRelation: '',
      emergencyName: '',
      emergencyRelation: '',
      emergencyMobile: '',
      allergiesText: '',
      medicalConditionsText: '',
      referralSource: '',
      notes: '',
      consentTreatment: true,
      consentCommunication: true
    }
  });

  React.useEffect(() => {
    if (!existingPatient) return;
    reset({
      name: existingPatient.name ?? '',
      mobile: existingPatient.mobile ?? '',
      alternateMobile: existingPatient.alternateMobile ?? '',
      gender: existingPatient.gender ?? 'Female',
      age: existingPatient.age !== undefined ? String(existingPatient.age) : '',
      ageUnit: existingPatient.ageUnit ?? 'years',
      dateOfBirth: existingPatient.dateOfBirth ? existingPatient.dateOfBirth.slice(0, 10) : '',
      email: existingPatient.email ?? '',
      bloodGroup: existingPatient.bloodGroup ?? '',
      occupation: existingPatient.occupation ?? '',
      address: existingPatient.address ?? '',
      city: existingPatient.city ?? '',
      state: existingPatient.state ?? '',
      postalCode: existingPatient.postalCode ?? '',
      guardianName: existingPatient.guardianName ?? '',
      guardianRelation: existingPatient.guardianRelation ?? '',
      emergencyName: existingPatient.emergencyContact?.name ?? '',
      emergencyRelation: existingPatient.emergencyContact?.relation ?? '',
      emergencyMobile: existingPatient.emergencyContact?.mobile ?? '',
      allergiesText: (existingPatient.allergies ?? []).join(', '),
      medicalConditionsText: (existingPatient.medicalConditions ?? []).join(', '),
      referralSource: existingPatient.referralSource ?? '',
      notes: existingPatient.notes ?? '',
      consentTreatment: true,
      consentCommunication: true
    });
  }, [existingPatient, reset]);

  const watchedName = watch('name');
  const watchedMobile = watch('mobile');
  const consentTreatment = watch('consentTreatment');
  const consentCommunication = watch('consentCommunication');

  const checkDuplicates = async () => {
    if (watchedName.trim().length < 2 || watchedMobile.trim().length < 5) return;
    try {
      const matches = await apiPost<IPatient[]>('/patients/check-duplicates', {
        name: watchedName.trim(),
        mobile: watchedMobile.trim()
      });
      setDuplicates(Array.isArray(matches) ? matches : []);
    } catch {
      // Ignore duplicate preflight failures
    }
  };

  const onSubmit = async (values: PatientFormValues) => {
    setServerError(null);
    const allergies = values.allergiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const medicalConditions = values.medicalConditionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Record<string, unknown> = {
      name: values.name.trim(),
      mobile: values.mobile.trim(),
      gender: values.gender,
      ageUnit: values.ageUnit,
      allergies,
      medicalConditions,
      status: 'active'
    };

    if (values.alternateMobile.trim()) payload.alternateMobile = values.alternateMobile.trim();
    if (values.age.trim()) payload.age = Number(values.age);
    if (values.dateOfBirth) payload.dateOfBirth = values.dateOfBirth;
    if (values.email.trim()) payload.email = values.email.trim();
    if (values.bloodGroup) payload.bloodGroup = values.bloodGroup;
    if (values.occupation.trim()) payload.occupation = values.occupation.trim();
    if (values.address.trim()) payload.address = values.address.trim();
    if (values.city.trim()) payload.city = values.city.trim();
    if (values.state.trim()) payload.state = values.state.trim();
    if (values.postalCode.trim()) payload.postalCode = values.postalCode.trim();
    if (values.guardianName.trim()) payload.guardianName = values.guardianName.trim();
    if (values.guardianRelation.trim()) payload.guardianRelation = values.guardianRelation.trim();
    if (values.referralSource.trim()) payload.referralSource = values.referralSource.trim();
    if (values.notes.trim()) payload.notes = values.notes.trim();

    if (values.emergencyName.trim() && values.emergencyMobile.trim()) {
      payload.emergencyContact = {
        name: values.emergencyName.trim(),
        relation: values.emergencyRelation.trim() || 'Family',
        mobile: values.emergencyMobile.trim()
      };
    }

    try {
      const saved = isEditing
        ? await apiPatch<IPatient>(`/patients/${id}`, payload)
        : await apiPost<IPatient>('/patients', payload);

      toast.success(
        isEditing ? 'Patient updated' : 'Patient registered',
        `${saved.name} (${saved.uhid || 'Profile saved'})`
      );
      navigate(`/clinic/patients/${saved._id}`);
    } catch (error) {
      setServerError(extractErrorMessage(error, 'Failed to save patient record.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEditing ? 'Update Patient Record' : 'Register New Patient'}
        description="Complete patient demographics, emergency contacts, clinical history, and consent preferences."
        actions={
          <Button
            variant="outline"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate('/clinic/patients')}
          >
            Back to Directory
          </Button>
        }
      />

      {serverError ? <Alert variant="danger">{serverError}</Alert> : null}

      {duplicates.length > 0 && !isEditing ? (
        <Alert variant="warning" title="Possible Duplicate Patient Match">
          <div className="mt-1 space-y-1.5">
            <p className="text-xs">
              Existing record(s) matched the name or mobile number you entered:
            </p>
            <div className="flex flex-wrap gap-2">
              {duplicates.map((dup) => (
                <Button
                  key={dup._id}
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => navigate(`/clinic/patients/${dup._id}`)}
                >
                  <AlertTriangle className="h-3 w-3 text-warning" />
                  {dup.name} ({dup.uhid || dup.mobile})
                </Button>
              ))}
            </div>
          </div>
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {/* Personal & Contact Information */}
        <Card>
          <CardHeader>
            <CardTitle>Personal & Contact Details</CardTitle>
            <CardDescription>Primary identification required to generate clinic UHID</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Full Name"
              required
              placeholder="e.g., Aarav Sharma"
              error={errors.name?.message}
              {...register('name', {
                required: 'Full name is required',
                minLength: { value: 2, message: 'Minimum 2 characters' },
                onBlur: checkDuplicates
              })}
            />

            <Input
              label="Mobile Number"
              required
              placeholder="10-15 digit mobile (e.g., 9876543210)"
              error={errors.mobile?.message}
              {...register('mobile', {
                required: 'Mobile number is required',
                pattern: {
                  value: /^\+?[0-9]{10,15}$/,
                  message: 'Enter a valid 10-15 digit mobile number'
                },
                onBlur: checkDuplicates
              })}
            />

            <Input
              label="Alternate Mobile"
              placeholder="Optional secondary number"
              {...register('alternateMobile')}
            />

            <Select
              label="Gender"
              required
              options={GENDERS.map((g) => ({ label: g, value: g }))}
              {...register('gender', { required: 'Gender is required' })}
            />

            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Age"
                type="number"
                min={0}
                max={150}
                placeholder="e.g., 34"
                {...register('age')}
              />
              <Select
                label="Unit"
                options={AGE_UNITS.map((u) => ({ label: u, value: u }))}
                {...register('ageUnit')}
              />
            </div>

            <Input label="Date of Birth" type="date" {...register('dateOfBirth')} />

            <Input
              label="Email Address"
              type="email"
              placeholder="patient@example.com"
              error={errors.email?.message}
              {...register('email', {
                pattern: {
                  value: /^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: 'Invalid email address'
                }
              })}
            />

            <Select
              label="Blood Group"
              options={[
                { label: 'Select blood group', value: '' },
                ...BLOOD_GROUPS.map((bg) => ({ label: bg, value: bg }))
              ]}
              {...register('bloodGroup')}
            />

            <Input label="Occupation" placeholder="e.g., Teacher, Engineer" {...register('occupation')} />
          </CardContent>
        </Card>

        {/* Address & Guardian / Emergency Contact */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Residential Address</CardTitle>
              <CardDescription>Used on invoices, prescriptions & follow-up reminders</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Textarea
                  label="Street Address"
                  placeholder="House/Flat No, Street, Landmark"
                  rows={2}
                  {...register('address')}
                />
              </div>
              <Input label="City" placeholder="e.g., Bengaluru" {...register('city')} />
              <Input label="State" placeholder="e.g., Karnataka" {...register('state')} />
              <Input label="Postal / PIN Code" placeholder="e.g., 560001" {...register('postalCode')} />
              <Input
                label="Referral Source"
                placeholder="Walk-in, Doctor referral, Google..."
                {...register('referralSource')}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Guardian & Emergency Contact</CardTitle>
              <CardDescription>Required for minors and emergency escalation</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Guardian Name"
                placeholder="Parent or legal guardian"
                {...register('guardianName')}
              />
              <Input
                label="Guardian Relation"
                placeholder="e.g., Father, Mother, Spouse"
                {...register('guardianRelation')}
              />
              <Input
                label="Emergency Contact Name"
                placeholder="Contact person name"
                {...register('emergencyName')}
              />
              <Input
                label="Relation"
                placeholder="e.g., Spouse, Sibling"
                {...register('emergencyRelation')}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Emergency Mobile Number"
                  placeholder="10-15 digit phone number"
                  error={errors.emergencyMobile?.message}
                  {...register('emergencyMobile', {
                    pattern: {
                      value: /^$|^\+?[0-9]{10,15}$/,
                      message: 'Enter a valid 10-15 digit phone number'
                    }
                  })}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Clinical History & Consents */}
        <Card>
          <CardHeader>
            <CardTitle>Clinical Background & Consents</CardTitle>
            <CardDescription>
              Comma-separated allergies and chronic conditions are highlighted during consultations
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                label="Known Allergies (comma-separated)"
                placeholder="e.g., Penicillin, Sulfa drugs, Peanuts"
                {...register('allergiesText')}
              />
              <Input
                label="Existing Medical Conditions (comma-separated)"
                placeholder="e.g., Type 2 Diabetes, Hypertension, Asthma"
                {...register('medicalConditionsText')}
              />
            </div>

            <Textarea
              label="Registration / Clinical Intake Notes"
              placeholder="Optional front-desk remarks or accessibility needs..."
              {...register('notes')}
            />

            <div className="grid grid-cols-1 gap-3 rounded-[10px] border border-border-subtle bg-ice-50 p-4 sm:grid-cols-2">
              <Checkbox
                label="General Outpatient Treatment Consent"
                description="Patient consents to clinical examination and care at this clinic."
                checked={consentTreatment}
                onChange={(e) => setValue('consentTreatment', e.target.checked)}
              />
              <Checkbox
                label="Appointment & Follow-up Notifications"
                description="Receive SMS/WhatsApp reminders for appointments and prescriptions."
                checked={consentCommunication}
                onChange={(e) => setValue('consentCommunication', e.target.checked)}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate('/clinic/patients')}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={isSubmitting}
            leftIcon={isEditing ? <Save className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          >
            {isEditing ? 'Save Patient Changes' : 'Register Patient & Generate UHID'}
          </Button>
        </div>
      </form>
    </div>
  );
}
