import * as React from 'react';
import { cn } from '@clinic-os/utilities';

export interface StatCardProps {
  label: string;
  value: string | number;
  note?: string;
  icon?: React.ReactNode;
  toneClassName?: string;
}

export function StatCard({
  label,
  value,
  note,
  icon,
  toneClassName = 'bg-ice-200 text-oxford-600'
}: StatCardProps) {
  return (
    <article className="flex gap-3.5 rounded-clinic border border-border bg-white p-4 shadow-panel">
      {icon ? (
        <div className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-[10px]', toneClassName)}>
          {icon}
        </div>
      ) : null}
      <div className="min-w-0">
        <p className="text-[11px] text-muted">{label}</p>
        <strong className="mt-1 block font-heading text-xl font-bold text-oxford-800">{value}</strong>
        {note ? <small className="mt-1 block text-[11px] text-slate-500">{note}</small> : null}
      </div>
    </article>
  );
}
