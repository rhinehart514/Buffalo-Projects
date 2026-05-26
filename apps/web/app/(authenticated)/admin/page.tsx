import type { Metadata } from "next";

import { AdminDashboard } from "./AdminDashboard";

export const metadata: Metadata = {
  title: "Admin — Buffalo Projects",
};

export default function AdminPage() {
  return <AdminDashboard />;
}
