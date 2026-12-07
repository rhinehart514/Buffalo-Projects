import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminDashboard } from "./AdminDashboard";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  // The open section is read from the address, which is only known in the
  // browser for this static page.
  return (
    <Suspense fallback={null}>
      <AdminDashboard />
    </Suspense>
  );
}
