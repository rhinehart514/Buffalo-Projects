import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { Nav } from "@/components/dashboard/nav";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/signin");
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Nav user={user} />
      <main className="flex-1 lg:ml-0 pt-16 lg:pt-0">{children}</main>
    </div>
  );
}
