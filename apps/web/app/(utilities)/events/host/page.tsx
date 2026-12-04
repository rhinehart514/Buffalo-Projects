import type { Metadata } from "next";

import { HostEvent } from "./HostEvent";

import { FormPage } from "@/components/patterns/FormPage";

export const metadata: Metadata = {
  title: "Host an event",
  description:
    "Put your night on Buffalo’s calendar. People take a spot on its page and you run the lineup from there. Every request is reviewed before it goes live.",
  robots: { index: false, follow: true },
};

export default function HostEventPage() {
  return (
    <FormPage wide>
      <HostEvent />
    </FormPage>
  );
}
