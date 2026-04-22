import type { Metadata } from "next";

import { NotificationsScreen } from "./NotificationsScreen";

export const metadata: Metadata = {
  title: "Notifications — Buffalo",
};

export default function NotificationsPage() {
  return <NotificationsScreen />;
}
