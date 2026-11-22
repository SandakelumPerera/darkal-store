import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';

type Props = {
  pageIndex: number;
  pageCount: number;
  onPageChange: (index: number) => void;
  previousLabel: string;
  nextLabel: string;
};

export function DataTablePagination({ pageIndex, pageCount, onPageChange, previousLabel, nextLabel }: Props) {
  const first = pageIndex === 0;
  const last = pageIndex === pageCount - 1;
  const arrowClass = 'rtl:[&_svg]:rotate-180';
  const disabledClass = 'pointer-events-none opacity-50';

  return (
    <div className="border-t px-4 py-3">
      <Pagination>
        <PaginationContent className="flex-wrap justify-center">
          <PaginationItem>
            <PaginationPrevious
              href="#" text={previousLabel} aria-label={previousLabel} aria-disabled={first}
              tabIndex={first ? -1 : undefined} className={first ? `${arrowClass} ${disabledClass}` : arrowClass}
              onClick={(event) => { event.preventDefault(); if (!first) onPageChange(pageIndex - 1); }}
            />
          </PaginationItem>
          {Array.from({ length: pageCount }, (_, index) => (
            <PaginationItem key={index}>
              <PaginationLink
                href="#" isActive={index === pageIndex}
                onClick={(event) => { event.preventDefault(); onPageChange(index); }}
              >
                {index + 1}
              </PaginationLink>
            </PaginationItem>
          ))}
          <PaginationItem>
            <PaginationNext
              href="#" text={nextLabel} aria-label={nextLabel} aria-disabled={last}
              tabIndex={last ? -1 : undefined} className={last ? `${arrowClass} ${disabledClass}` : arrowClass}
              onClick={(event) => { event.preventDefault(); if (!last) onPageChange(pageIndex + 1); }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
