import { getPageMetadata, type LocaleMetadataProps } from '@/lib/page-metadata';
import { AdminWorkspace } from '@/components/admin/admin-workspace';

export function generateMetadata({ params }: LocaleMetadataProps) {
  return getPageMetadata(params, 'admin');
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminWorkspace>{children}</AdminWorkspace>;
}
