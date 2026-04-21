import type { Metadata } from "next";

import { MessagesScreen } from "./MessagesScreen";

export const metadata: Metadata = {
  title: "Messages — Buffalo",
};

export default function MessagesPage() {
  return <MessagesScreen />;
}
