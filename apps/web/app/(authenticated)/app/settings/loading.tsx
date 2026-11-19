import { Standby } from "@/profile/Standby";

// The settings layout already draws the profile's screen; this is its header.
export default function Loading() {
  return <Standby status="loading" what="your settings" />;
}
