import { redirect } from "next/navigation";

import { ManagementSignUpScreen } from "./management-screen";

import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";

// Resource access creates an authenticated identity without Builder onboarding.
// Other destinations retain the existing /join account handoff.
export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({ start: "account" });
  const raw = params["redirect"];
  const redirectTo = Array.isArray(raw) ? raw[0] : raw;
  if (redirectTo && isResourceAccessRedirect(redirectTo)) {
    return <ManagementSignUpScreen destination={redirectTo} />;
  }
  if (
    redirectTo &&
    redirectTo.startsWith("/") &&
    !redirectTo.startsWith("//")
  ) {
    query.set("redirect", redirectTo);
  }
  redirect(`/join?${query.toString()}`);
}
