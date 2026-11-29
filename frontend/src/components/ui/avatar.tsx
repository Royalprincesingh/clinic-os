import * as React from 'react';
import { cn } from '@/lib/cn';
import { getInitials } from '@/lib/formatters';

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string | null;
  alt?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const sizeClasses: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px] rounded-[7px]',
  sm: 'h-8 w-8 text-[11px] rounded-[9px]',
  md: 'h-9 w-9 text-xs rounded-[10px]',
  lg: 'h-11 w-11 text-sm rounded-[11px]',
  xl: 'h-14 w-14 text-base rounded-[12px]'
};

export function Avatar({ src, alt, name, size = 'md', className, children, ...props }: AvatarProps) {
  const [imgError, setImgError] = React.useState(false);

  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-accent font-heading font-bold text-primary select-none',
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {src && !imgError ? (
        <img
          src={src}
          alt={alt ?? name ?? 'Avatar'}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{children ?? getInitials(name ?? alt)}</span>
      )}
    </div>
  );
}

export function AvatarImage(props: React.ImgHTMLAttributes<HTMLImageElement>) {
  return <img {...props} className={cn('h-full w-full object-cover', props.className)} />;
}

export function AvatarFallback({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cn('flex h-full w-full items-center justify-center', className)} {...props}>
      {children}
    </span>
  );
}
