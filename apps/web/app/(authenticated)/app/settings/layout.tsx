import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Screen } from "@/shell/Screen";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <Screen>{children}</Screen>;
}
