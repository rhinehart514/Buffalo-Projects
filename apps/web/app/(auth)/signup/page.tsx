import { redirect } from "next/navigation";

import { ManagementSignUpScreen } from "./management-screen";

import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";

// D — one account funnel. /signup folds into the paste-first /join flow: this
// route forwards to the claim step (`start=account`), preserving any post-auth
// `redirect` the old sign-up honored (e.g. invite acceptance). The standalone
// sign-up screen is retired so account creation has a single home.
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
