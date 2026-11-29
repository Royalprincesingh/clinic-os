import * as React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Eye, EyeOff, HeartPulse, KeyRound, Lock } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiPost, extractErrorMessage } from '@/lib/api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

interface ResetPasswordValues {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get('token') ?? '';

  const [showPassword, setShowPassword] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<ResetPasswordValues>({
    defaultValues: {
      token: tokenFromUrl,
      newPassword: '',
      confirmPassword: ''
    }
  });

  const passwordValue = watch('newPassword');

  const onSubmit = async (values: ResetPasswordValues) => {
    setServerError(null);
    try {
      await apiPost('/auth/reset-password', {
        token: values.token.trim(),
        newPassword: values.newPassword
      });
      setDone(true);
      toast.success('Password updated', 'You can now sign in with your new password.');
      window.setTimeout(() => navigate('/login', { replace: true }), 1800);
    } catch (error) {
      setServerError(extractErrorMessage(error, 'Reset token is invalid or has expired.'));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-5">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-[430px] space-y-5"
      >
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary text-white">
            <HeartPulse className="h-5 w-5" />
          </div>
          <span className="font-heading text-lg font-bold text-oxford-900">Clinic OS</span>
        </div>

        <div className="clinic-card p-6 sm:p-8">
          {done ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-success-soft text-success">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="font-heading text-xl font-bold text-oxford-900">
                Password Reset Complete
              </h1>
              <p className="text-[13px] text-ink-muted">
                Redirecting you to the Clinic OS sign-in page...
              </p>
              <Link to="/login" className="block pt-2">
                <Button className="w-full">Go to Sign In</Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <h1 className="font-heading text-xl font-bold text-oxford-900">
                  Choose a new password
                </h1>
                <p className="text-[13px] text-ink-muted">
                  Use at least 8 characters with uppercase, lowercase, and a number.
                </p>
              </div>

              {serverError ? (
                <Alert variant="danger" className="mt-5">
                  {serverError}
                </Alert>
              ) : null}

              <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
                {!tokenFromUrl ? (
                  <Input
                    label="Reset Token"
                    placeholder="Paste token from email"
                    required
                    leftIcon={<KeyRound className="h-4 w-4" />}
                    error={errors.token?.message}
                    {...register('token', { required: 'Reset token is required' })}
                  />
                ) : (
                  <input type="hidden" {...register('token', { required: true })} />
                )}

                <Input
                  label="New Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  required
                  leftIcon={<Lock className="h-4 w-4" />}
                  rightIcon={
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="text-ink-muted hover:text-primary"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  error={errors.newPassword?.message}
                  {...register('newPassword', {
                    required: 'New password is required',
                    minLength: { value: 8, message: 'Password must be at least 8 characters' }
                  })}
                />

                <Input
                  label="Confirm Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Re-enter new password"
                  required
                  leftIcon={<Lock className="h-4 w-4" />}
                  error={errors.confirmPassword?.message}
                  {...register('confirmPassword', {
                    required: 'Please confirm your password',
                    validate: (val) => val === passwordValue || 'Passwords do not match'
                  })}
                />

                <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                  Update Password
                </Button>
              </form>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
