import type { Metadata } from 'next';
import { AuthGuard } from '@/components/admin/AuthGuard';

export const metadata: Metadata = {
  title: 'TKL Admin',
  robots: { index: false, follow: false },
};

// Alla /admin/*-routes renderas inom AuthGuard (klientsidig grind: Firebase Auth +
// dokument i admins/{email}). Det verkliga skyddet är Firestore-reglerna.
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthGuard>{children}</AuthGuard>;
}
