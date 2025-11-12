import { DashboardScreen } from "./DashboardScreen";

// Force dynamic rendering - this page must not be statically generated
export const dynamic = "force-dynamic";

export default function ProfilePage() {
  return <DashboardScreen />;
}
