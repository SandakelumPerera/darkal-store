import type { Metadata } from 'next';

import AdminDashboard from '@/components/admin/admin-dashboard';

export const metadata: Metadata = {
  title: 'Admin | Product management',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminDashboard />;
}
