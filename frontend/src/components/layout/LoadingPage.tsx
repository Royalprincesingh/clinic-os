import { HeartPulse } from 'lucide-react';
import { Skeleton, SkeletonCard } from '@/components/ui/skeleton';

export function LoadingPage({ label = 'Loading clinic workspace...' }: { label?: string }) {
  return (
    <div className="space-y-6 p-1">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-7 w-64" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-32" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>

      <div className="clinic-card flex flex-col items-center justify-center py-14 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-accent text-primary animate-pulse">
          <HeartPulse className="h-5 w-5" />
        </div>
        <p className="mt-3 text-xs font-medium text-ink-muted">{label}</p>
      </div>
    </div>
  );
}
