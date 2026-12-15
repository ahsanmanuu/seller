import React from 'react';
import AdminParentBar from '@/components/admin/AdminParentBar';
import AdminParentFooter from '@/components/admin/AdminParentFooter';

// Shared parent navigation for all standalone admin pages. The SuperAdmin
// console at /admin is a route handler (not a page), so it is unaffected
// and keeps its own header/sidebar.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AdminParentBar />
      {children}
      <AdminParentFooter />
    </>
  );
}
