import * as React from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, HeartPulse, Lock, Mail, ShieldCheck, Shield, Building2, Stethoscope } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useClinicStore } from '@/stores/clinicStore';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

interface LoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user: currentUser, login, isAuthenticated } = useAuth();
  const setClinicInfo = useClinicStore((s) => s.setClinicInfo);

  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const redirectTo =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/';

  React.useEffect(() => {
    if (isAuthenticated) {
      const dest =
        !redirectTo || redirectTo === '/' || redirectTo === '/login'
          ? '/clinic/dashboard'
          : redirectTo;
      navigate(dest, { replace: true });
    }
  }, [isAuthenticated, currentUser, navigate, redirectTo]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true
    }
  });

  const rememberMe = watch('rememberMe');

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login({
        email: values.email.trim(),
        password: values.password,
        rememberMe: values.rememberMe
      });
      if (user.clinicId || user.tenantId) {
        setClinicInfo({ clinicId: user.clinicId ?? user.tenantId });
      }
      toast.success('Welcome back', `Signed in as ${user.name}`);
      const dest =
        !redirectTo || redirectTo === '/' || redirectTo === '/login'
          ? '/clinic/dashboard'
          : redirectTo;
      navigate(dest, { replace: true });
    } catch (error) {
      setServerError(extractErrorMessage(error, 'Invalid email or password. Please try again.'));
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Left Brand / Assurance Panel */}
      <div className="hidden lg:flex lg:w-[46%] flex-col justify-between bg-primary p-10 text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-secondary/20 blur-3xl" />
        <div className="absolute -left-16 bottom-12 h-64 w-64 rounded-full bg-ice-200/10 blur-2xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-white/15 backdrop-blur-sm border border-white/15">
            <HeartPulse className="h-6 w-6 text-white" />
          </div>
          <div>
            <span className="font-heading text-lg font-bold tracking-tight">Clinic OS</span>
            <p className="text-xs text-oxford-100">Outpatient, Pharmacy & Finance Suite</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-ice-100">
            <ShieldCheck className="h-3.5 w-3.5" />
            HIPAA-grade Role-Based Access Control
          </div>
          <h1 className="font-heading text-3xl font-bold leading-tight">
            Calm, synchronized clinic operations from reception desk to pharmacy.
          </h1>
          <p className="text-sm leading-relaxed text-oxford-100">
            Manage patient UHIDs, real-time OPD queues, doctor consultations, e-prescriptions,
            billing, and pharmacy inventory in one multi-branch workspace.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              { label: 'OPD Queue', value: 'Live Sync' },
              { label: 'Multi-Branch', value: 'Tenant Safe' },
              { label: 'Pharmacy POS', value: 'FEFO Ready' }
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-[12px] border border-white/15 bg-white/10 p-3 backdrop-blur-sm"
              >
                <p className="text-[11px] text-oxford-100">{item.label}</p>
                <p className="mt-0.5 font-heading text-sm font-bold text-white">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-oxford-100/80">
          © {new Date().getFullYear()} Clinic OS. Authorized clinic personnel only.
        </p>
      </div>

      {/* Right Login Card */}
      <div className="flex flex-1 flex-col items-center justify-center p-5 sm:p-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="w-full max-w-[420px] space-y-6"
        >
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary text-white">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-base font-bold text-oxford-900">Clinic OS</p>
              <p className="text-xs text-ink-muted">Staff Portal</p>
            </div>
          </div>

          <div className="clinic-card p-6 sm:p-8">
            <div className="space-y-1.5">
              <h2 className="font-heading text-xl font-bold text-oxford-900">
                Sign in to Clinic OS
              </h2>
              <p className="text-[13px] text-ink-muted">
                Single sign-in for Platform Super Admin, Clinic Owners, and Medical Staff.
              </p>
            </div>

            {/* Quick Demo Access Bar */}
            <div className="mt-4 rounded-xl border border-ice-200 bg-ice-50/60 p-2.5">
              <div className="flex items-center justify-between pb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-oxford-500">
                  Quick-Fill Demo Credentials
                </span>
                <span className="text-[10px] text-ink-muted">Click to populate</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setValue('email', 'admin@clinicos.local', { shouldValidate: true });
                    setValue('password', 'ClinicOsAdmin!2024', { shouldValidate: true });
                    setServerError(null);
                  }}
                  className="flex items-center gap-2 rounded-lg border border-border bg-white px-2.5 py-1.5 text-left text-xs transition-colors hover:border-primary/50 hover:bg-ice-50"
                >
                  <Shield className="h-3.5 w-3.5 text-primary shrink-0" />
                  <div className="truncate">
                    <p className="font-semibold text-oxford-900 leading-tight">Super Admin</p>
                    <p className="text-[10px] text-ink-muted truncate">admin@clinicos.local</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setValue('email', 'admin@clinic.local', { shouldValidate: true });
                    setValue('password', 'Admin@1234', { shouldValidate: true });
                    setServerError(null);
                  }}
                  className="flex items-center gap-2 rounded-lg border border-border bg-white px-2.5 py-1.5 text-left text-xs transition-colors hover:border-primary/50 hover:bg-ice-50"
                >
                  <Building2 className="h-3.5 w-3.5 text-secondary shrink-0" />
                  <div className="truncate">
                    <p className="font-semibold text-oxford-900 leading-tight">Clinic Admin</p>
                    <p className="text-[10px] text-ink-muted truncate">admin@clinic.local</p>
                  </div>
                </button>
              </div>
            </div>

            {serverError ? (
              <Alert variant="danger" className="mt-5">
                {serverError}
              </Alert>
            ) : null}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="admin@clinicos.local or staff@clinic.in"
                required
                leftIcon={<Mail className="h-4 w-4" />}
                error={errors.email?.message}
                {...register('email', {
                  required: 'Email address is required',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: 'Enter a valid email address'
                  }
                })}
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                leftIcon={<Lock className="h-4 w-4" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="text-ink-muted hover:text-primary"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
                error={errors.password?.message}
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 6, message: 'Password must be at least 6 characters' }
                })}
              />

              <div className="flex items-center justify-between pt-1">
                <Checkbox
                  label="Remember me"
                  checked={rememberMe}
                  onChange={(e) => setValue('rememberMe', e.target.checked)}
                />
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-secondary hover:text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                Sign In to Workspace
              </Button>
            </form>
          </div>

          <p className="text-center text-xs text-ink-muted">
            First time signing in via invite link?{' '}
            <Link to="/setup-password" className="font-semibold text-secondary hover:underline">
              Set up your password
            </Link>
          </p>

          <p className="mt-4 text-center text-[11px] text-ink-subtle">
            Powered by Bharat Expert Gen Technologies Pvt. Ltd.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
