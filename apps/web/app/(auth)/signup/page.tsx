import { redirect } from "next/navigation";

import { ManagementSignUpScreen } from "./management-screen";

import { authReturnPath } from "@/lib/authReturnPath";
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
  const redirectTo = authReturnPath(Array.isArray(raw) ? raw[0] : raw);
  if (redirectTo && isResourceAccessRedirect(redirectTo)) {
    return <ManagementSignUpScreen destination={redirectTo} />;
  }
  if (redirectTo) {
    query.set("redirect", redirectTo);
  }
  redirect(`/join?${query.toString()}`);
}
