// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — POD DASHBOARD (SERVER COMPONENT)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import PodDashboard from "./PodDashboard";

export const metadata = {
  title: "Pod Dashboard — Buffalo Projects",
};

export default function PodPage() {
  return (
    <main className="min-h-screen bg-black text-white">
      <PodDashboard />
    </main>
  );
}
