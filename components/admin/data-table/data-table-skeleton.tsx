import { Skeleton } from '@/components/ui/skeleton';

export function DataTableActionsSkeleton({ withLabels = false }: { withLabels?: boolean }) {
  return (
    <div className="flex justify-end gap-1">
      {[0, 1].map((action) => (
        <div key={action} className="flex h-8 items-center gap-1.5 px-3">
          <Skeleton className="size-4" />
          {withLabels && <Skeleton className="hidden h-4 w-10 sm:block" />}
        </div>
      ))}
    </div>
  );
}
