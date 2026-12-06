export type AdminPage<T> = { items: T[]; total: number; page: number; pageCount: number };
export type AdminListQuery = {
  page?: number; pageSize?: number; search?: string;
  sortBy?: string; sortDirection?: 'asc' | 'desc'; locale?: 'en' | 'ar';
  orderStatus?: string; paymentStatus?: string; method?: string;
  dateMode?: 'all' | 'today' | 'week' | 'custom'; startDate?: string; endDate?: string;
  category?: string; availability?: boolean; featured?: boolean;
};
