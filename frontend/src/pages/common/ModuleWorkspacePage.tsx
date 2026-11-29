import React from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/card';
import { Activity, Clock, ShieldCheck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ModuleWorkspacePageProps {
  moduleKey: string;
  title?: string;
  description?: string;
}

const MODULE_CONFIGS: Record<string, { title: string; description: string; link?: string; linkLabel?: string }> = {
  billing: {
    title: 'Billing & Invoicing',
    description: 'Patient bills, invoices, itemized services, tax computation, and receipts register.',
    link: '/clinic/finance/dashboard',
    linkLabel: 'Go to Finance Dashboard'
  },
  pharmacy: {
    title: 'Pharmacy & Medicine Master',
    description: 'Drug formulary, batch tracking, inventory expiry, and retail dispensing.',
    link: '/clinic/reports',
    linkLabel: 'View Pharmacy Reports'
  },
  settings: {
    title: 'Clinic Settings & Configuration',
    description: 'Manage clinic branches, tax rules, consultation fee templates, and operational policies.',
    link: '/clinic/finance/dashboard',
    linkLabel: 'Return to Finance'
  },
  appointments: {
    title: 'Appointments Management',
    description: 'Doctor schedules, patient appointments booking, cancellations, and tokens.',
    link: '/clinic/patients',
    linkLabel: 'View Patients List'
  },
  opd: {
    title: 'OPD Queue Management',
    description: 'Live patient queue, triage vitals, consultation status, and room routing.',
    link: '/clinic/patients',
    linkLabel: 'View Patients'
  },
  consultations: {
    title: 'Clinical Consultations',
    description: 'EMR, SOAP notes, physical examination records, and diagnosis history.',
    link: '/clinic/patients',
    linkLabel: 'Select Patient to Consult'
  },
  prescriptions: {
    title: 'Prescriptions Master',
    description: 'Digital prescriptions, dosage scheduling, and pharmacy dispensing instructions.',
    link: '/clinic/patients',
    linkLabel: 'View Patients'
  }
};

export default function ModuleWorkspacePage({ moduleKey, title, description }: ModuleWorkspacePageProps) {
  const conf = MODULE_CONFIGS[moduleKey] ?? {
    title: title ?? `${moduleKey.toUpperCase()} Workspace`,
    description: description ?? 'Dedicated clinical module workspace.'
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={title ?? conf.title}
        description={description ?? conf.description}
      />

      <Card className="p-8 border border-border bg-white rounded-xl shadow-xs">
        <div className="max-w-xl space-y-4">
          <div className="flex items-center gap-3 text-oxford-900">
            <div className="p-3 rounded-lg bg-ice-50 border border-oxford-100 text-oxford-700">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-oxford-900">{conf.title}</h3>
              <p className="text-xs text-ink-muted">Active Clinic OS Module</p>
            </div>
          </div>

          <p className="text-sm text-ink-muted leading-relaxed">
            {conf.description}
          </p>

          <div className="pt-4 flex items-center gap-4 text-xs text-ink-subtle">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Role-Based Access Guarded</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-oxford-600" />
              <span>Audit Logged</span>
            </div>
          </div>

          {conf.link && (
            <div className="pt-4">
              <Link
                to={conf.link}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-oxford-900 text-white text-xs font-semibold hover:bg-oxford-800 transition-colors"
              >
                <span>{conf.linkLabel ?? 'Open Workspace'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
