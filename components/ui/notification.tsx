'use client';

import type { ComponentProps, ReactNode } from 'react';
import { CircleCheckIcon, CircleXIcon, InfoIcon, Loader2Icon, TriangleAlertIcon, XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export const notificationCloseClassName = 'inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4';

type NotificationProps = Omit<ComponentProps<'div'>, 'title'> & {
  title: ReactNode;
  description?: ReactNode;
  type?: string;
  action?: ReactNode;
  closeButton?: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
};

function NotificationIcon({ type = 'info' }: { type?: string }) {
  const className = 'size-6';
  let icon: ReactNode;
  switch (type) {
    case 'success':
      icon = <CircleCheckIcon className={cn(className, 'fill-emerald-500 text-white')} />;
      break;
    case 'warning':
      icon = <TriangleAlertIcon className={cn(className, 'fill-amber-500 text-white')} />;
      break;
    case 'error':
      icon = <CircleXIcon className={cn(className, 'fill-red-500 text-white')} />;
      break;
    case 'loading':
      icon = <Loader2Icon className={cn(className, 'animate-spin text-blue-500 motion-reduce:animate-none')} />;
      break;
    default:
      icon = <InfoIcon className={cn(className, 'fill-blue-500 text-white')} />;
  }
  return <span data-slot="notification-icon" aria-hidden="true" className="mt-0.5 shrink-0">{icon}</span>;
}

export function Notification({
  title, description, type = 'info', action, closeButton, onClose,
  closeLabel = 'Close notification', className, ...props
}: NotificationProps) {
  return (
    <div
      data-slot="notification"
      data-type={type}
      className={cn(
        'flex w-full items-start gap-3 rounded-lg border border-border/50 bg-popover p-6 text-popover-foreground shadow-[0_6px_16px_0_rgb(0_0_0/0.08),0_3px_6px_-4px_rgb(0_0_0/0.12)]',
        className,
      )}
      {...props}
    >
      <NotificationIcon type={type} />
      <div className="min-w-0 flex-1">
        <div data-slot="notification-title" className="text-base font-medium leading-6 [overflow-wrap:anywhere]">{title}</div>
        {description != null && (
          <div data-slot="notification-description" className="mt-2 text-sm leading-6 [overflow-wrap:anywhere]">{description}</div>
        )}
        {action && <div data-slot="notification-action" className="mt-3">{action}</div>}
      </div>
      {closeButton ?? (onClose && (
        <button type="button" aria-label={closeLabel} onClick={onClose} className={notificationCloseClassName}>
          <XIcon aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

export type { NotificationProps };
