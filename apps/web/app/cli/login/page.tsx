import type { Metadata } from "next";
import { Suspense } from "react";

import { CliLoginScreen } from "./screen";

import { FormPage } from "@/components/patterns/FormPage";

export const metadata: Metadata = {
  title: "Connect Buffalo CLI",
  description: "Authorize the Buffalo CLI from your browser.",
};

export const dynamic = "force-dynamic";

export default function CliLoginPage() {
  // No route group wraps /cli, so the page draws its own main landmark.
  return (
    <main id="main-content">
      <Suspense
        fallback={
          <FormPage maxWidth={576}>
            <p className="text-ink-2">Preparing CLI login…</p>
          </FormPage>
        }
      >
        <CliLoginScreen />
      </Suspense>
    </main>
  );
}
