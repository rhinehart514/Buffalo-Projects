import type { Metadata } from "next";

import { SettingsSearchPrototype } from "./SettingsSearchPrototype";

export const metadata: Metadata = {
  title: "Settings search prototype",
  description:
    "A provisional settings search prototype rendered on the real Buffalo Projects web stack.",
  robots: { index: false, follow: false },
};

export default function SettingsSearchPage() {
  return <SettingsSearchPrototype />;
}
