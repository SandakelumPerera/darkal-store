import { getPageMetadata } from '@/lib/page-metadata';
import { AdminWorkspace } from '@/components/admin/admin-workspace';

export function generateMetadata() {
  return getPageMetadata('admin');
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminWorkspace>{children}</AdminWorkspace>;
}
