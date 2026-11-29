import * as React from 'react';
import { cn } from '@/lib/cn';
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs';

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  hideBreadcrumbs?: boolean;
  className?: string;
}

export function PageHeader({
  title,
  description,
  actions,
  badge,
  breadcrumbs,
  hideBreadcrumbs = false,
  className
}: PageHeaderProps) {
  return (
    <div className={cn('space-y-2', className)}>
      {!hideBreadcrumbs ? <Breadcrumbs items={breadcrumbs} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-xl font-bold tracking-tight text-oxford-900 sm:text-2xl">
              {title}
            </h1>
            {badge}
          </div>
          {description ? (
            <p className="mt-1 text-[13px] text-ink-muted">{description}</p>
          ) : null}
        </div>

        {actions ? (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}
