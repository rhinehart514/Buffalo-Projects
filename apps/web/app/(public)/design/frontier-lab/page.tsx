import type { Metadata } from "next";

import { FrontierLab } from "./FrontierLab";

export const metadata: Metadata = {
  title: "Product system interface study — Buffalo Projects",
  description:
    "An interactive evolution of the Buffalo Projects identity across Project, intelligence, operating, and Map surfaces.",
  robots: { index: false, follow: false },
};

export default function FrontierLabPage() {
  return <FrontierLab />;
}
