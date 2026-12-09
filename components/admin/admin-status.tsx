import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

export function PendingLabel({ children }: { children: ReactNode }) {
  return (
    <>
      <Spinner
        aria-hidden
        data-icon="inline-start"
        className="motion-reduce:animate-none"
      />{' '}
      {children}
    </>
  );
}

export function AdminStatus({
  kind,
  children,
}: {
  kind: 'loading' | 'error';
  children: ReactNode;
}) {
  return (
    <p
      role={kind === 'loading' ? 'status' : 'alert'}
      className={
        kind === 'loading'
          ? 'flex items-center justify-center gap-2 py-20 text-center text-muted-foreground'
          : 'text-sm text-destructive'
      }
    >
      {kind === 'loading' ? <PendingLabel>{children}</PendingLabel> : children}
    </p>
  );
}

export function AdminRetry({
  message,
  label,
  onRetry,
}: {
  message: string;
  label: string;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-4 rounded-2xl border bg-card p-5">
      <AdminStatus kind="error">{message}</AdminStatus>
      <Button variant="outline" onClick={onRetry}>
        {label}
      </Button>
    </div>
  );
}
