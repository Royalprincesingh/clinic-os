import * as React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Eye, EyeOff, HeartPulse, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiPost, extractErrorMessage } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

interface SetupPasswordValues {
  token: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export default function SetupPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const inviteToken = searchParams.get('token') ?? '';

  const [showPassword, setShowPassword] = React.useState(false);
  const [completed, setCompleted] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<SetupPasswordValues>({
    defaultValues: {
      token: inviteToken,
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
    }
  });

  const newPassword = watch('newPassword');

  const onSubmit = async (values: SetupPasswordValues) => {
    setServerError(null);
    try {
      if (isAuthenticated && !values.token) {
        await apiPost('/auth/change-password', {
          currentPassword: values.currentPassword,
          newPassword: values.newPassword
        });
      } else {
        await apiPost('/auth/reset-password', {
          token: values.token.trim(),
          newPassword: values.newPassword
        });
      }
      setCompleted(true);
      toast.success('Account activated', 'Your Clinic OS password is set.');
      window.setTimeout(() => navigate(isAuthenticated ? '/' : '/login', { replace: true }), 1600);
    } catch (error) {
      setServerError(
        extractErrorMessage(error, 'Unable to set password. Verify your invite token or credentials.')
      );
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-5">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-[440px] space-y-5"
      >
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary text-white">
            <HeartPulse className="h-5 w-5" />
          </div>
          <span className="font-heading text-lg font-bold text-oxford-900">Clinic OS</span>
        </div>

        <div className="clinic-card p-6 sm:p-8">
          {completed ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-success-soft text-success">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="font-heading text-xl font-bold text-oxford-900">
                Password Configured
              </h1>
              <p className="text-[13px] text-ink-muted">
                Your staff account is ready. Redirecting you now...
              </p>
              <Link to={isAuthenticated ? '/' : '/login'} className="block pt-2">
                <Button className="w-full">Continue</Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-accent text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="font-heading text-lg font-bold text-oxford-900">
                    First-Time Password Setup
                  </h1>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Create a strong personal password to activate your clinic staff account.
                  </p>
                </div>
              </div>

              {serverError ? (
                <Alert variant="danger" className="mt-5">
                  {serverError}
                </Alert>
              ) : null}

              <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
                {isAuthenticated && !inviteToken ? (
                  <Input
                    label="Temporary Password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter temporary password"
                    required
                    leftIcon={<Lock className="h-4 w-4" />}
                    error={errors.currentPassword?.message}
                    {...register('currentPassword', {
                      required: 'Temporary password is required'
                    })}
                  />
                ) : (
                  <Input
                    label="Onboarding / Invite Token"
                    placeholder="Paste token from welcome email"
                    required
                    leftIcon={<KeyRound className="h-4 w-4" />}
                    error={errors.token?.message}
                    {...register('token', {
                      required: 'Onboarding token is required'
                    })}
                  />
                )}

                <Input
                  label="Create Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="At least 8 characters"
                  required
                  leftIcon={<Lock className="h-4 w-4" />}
                  rightIcon={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="text-ink-muted hover:text-primary"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  error={errors.newPassword?.message}
                  {...register('newPassword', {
                    required: 'Password is required',
                    minLength: { value: 8, message: 'Password must be at least 8 characters' }
                  })}
                />

                <Input
                  label="Confirm Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Repeat password"
                  required
                  leftIcon={<Lock className="h-4 w-4" />}
                  error={errors.confirmPassword?.message}
                  {...register('confirmPassword', {
                    required: 'Please confirm your password',
                    validate: (v) => v === newPassword || 'Passwords do not match'
                  })}
                />

                <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                  Save & Activate Account
                </Button>
              </form>

              <div className="mt-5 text-center">
                <Link to="/login" className="text-xs font-semibold text-secondary hover:underline">
                  Already configured? Sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
