import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import WorkspaceScreen from "./WorkspaceScreen";

export const metadata = {
  title: "Workspace — Buffalo Projects",
};

export default async function WorkspacePage() {
  const cookieStore = await cookies();
  const session = cookieStore.get("session")?.value;

  if (!session) {
    redirect("/login");
  }

  return <WorkspaceScreen />;
}
