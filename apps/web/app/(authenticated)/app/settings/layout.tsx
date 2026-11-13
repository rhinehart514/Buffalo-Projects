import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SettingsShell } from "./SettingsShell";

import { publicProfilesOpen } from "@/domain/publicProfiles";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <SettingsShell publicOpen={publicProfilesOpen()}>{children}</SettingsShell>
  );
}
