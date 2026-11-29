import * as React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallbackTitle?: string },
  ErrorBoundaryState
> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center bg-background p-6">
          <Card className="w-full max-w-md p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-danger-soft text-danger">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-heading text-lg font-bold text-oxford-900">
              {this.props.fallbackTitle ?? 'Something went wrong'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              {this.state.error?.message ??
                'An unexpected rendering error occurred. You can retry without losing saved clinic data.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <Button variant="outline" onClick={() => window.location.reload()}>
                Reload App
              </Button>
              <Button leftIcon={<RotateCw className="h-3.5 w-3.5" />} onClick={this.handleReset}>
                Try Again
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
