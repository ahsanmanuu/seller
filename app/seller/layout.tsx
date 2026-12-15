import React from 'react';
import SellerStoreLockGate from '@/components/seller/SellerStoreLockGate';

// Wraps all seller pages with the SuperAdmin deactivation lock gate.
// Renders nothing unless the signed-in seller's store is deactivated.
export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SellerStoreLockGate />
      {children}
    </>
  );
}
