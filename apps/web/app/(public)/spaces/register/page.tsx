import { SpaceRegistration } from "./screen";

import { publicPageMetadata } from "@/lib/publicPages";

export const metadata = publicPageMetadata({ title: "Register your Space" });

export default function RegisterSpacePage() {
  return <SpaceRegistration />;
}
