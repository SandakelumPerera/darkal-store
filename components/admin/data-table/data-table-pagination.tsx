import { Fragment } from 'react';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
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
  const pages = [...new Set([0, pageCount - 1, pageIndex - 1, pageIndex, pageIndex + 1])]
    .filter(index => index >= 0 && index < pageCount).sort((a, b) => a - b);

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
          {pages.map((index, position) => (
            <Fragment key={index}>
              {position > 0 && index > pages[position - 1] + 1 && <PaginationItem><PaginationEllipsis /></PaginationItem>}
              <PaginationItem>
                <PaginationLink
                  href="#" isActive={index === pageIndex}
                  onClick={(event) => { event.preventDefault(); onPageChange(index); }}
                >
                  {index + 1}
                </PaginationLink>
              </PaginationItem>
            </Fragment>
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
