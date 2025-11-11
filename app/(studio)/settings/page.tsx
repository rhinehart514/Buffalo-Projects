import { SettingsScreen } from "./SettingsScreen";

// Force dynamic rendering - this page must not be statically generated
export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return <SettingsScreen />;
}
