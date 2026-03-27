import type { Metadata } from "next";

import { ToolsScreen } from "./ToolsScreen";

export const metadata: Metadata = {
  title: "Tools — Buffalo Projects",
};

export default function ToolsPage() {
  return <ToolsScreen />;
}
