import * as React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, HeartPulse, Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { apiPost, extractErrorMessage } from '@/lib/api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ForgotPasswordValues {
  email: string;
}

export default function ForgotPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<ForgotPasswordValues>({
    defaultValues: { email: '' }
  });

  const onSubmit = async (values: ForgotPasswordValues) => {
    setServerError(null);
    try {
      await apiPost('/auth/forgot-password', { email: values.email.trim() });
      setSubmittedEmail(values.email.trim());
    } catch (error) {
      setServerError(extractErrorMessage(error, 'Unable to send reset instructions.'));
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
          {submittedEmail ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-success-soft text-success">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="font-heading text-xl font-bold text-oxford-900">
                Check your inbox
              </h1>
              <p className="text-[13px] leading-relaxed text-ink-muted">
                If an account exists for <strong className="text-oxford-800">{submittedEmail}</strong>,
                we’ve sent a password reset link with expiry instructions.
              </p>
              <Link to="/login" className="block pt-2">
                <Button className="w-full" variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                  Back to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <h1 className="font-heading text-xl font-bold text-oxford-900">
                  Reset your password
                </h1>
                <p className="text-[13px] text-ink-muted">
                  Enter your registered staff email and we’ll send you a secure reset link.
                </p>
              </div>

              {serverError ? (
                <Alert variant="danger" className="mt-5">
                  {serverError}
                </Alert>
              ) : null}

              <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
                <Input
                  label="Staff Email"
                  type="email"
                  placeholder="name@clinic.in"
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

                <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                  Send Reset Link
                </Button>
              </form>

              <div className="mt-5 text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Return to login
                </Link>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
