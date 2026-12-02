import { redirect } from "next/navigation";

import { ManagementSignUpScreen } from "./management-screen";

import { authReturnPath } from "@/lib/authReturnPath";
import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// Resource access creates an authenticated identity without Builder onboarding.
// Every other sign-up starts at /beta, the one door for builders; the proxy
// sends it there before this page renders, and this is the fallback.
export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const redirectTo = authReturnPath(first(params["redirect"]));
  if (redirectTo && isResourceAccessRedirect(redirectTo)) {
    return <ManagementSignUpScreen destination={redirectTo} />;
  }
  const query = new URLSearchParams();
  if (redirectTo) {
    query.set("redirect", redirectTo);
  }
  const code = first(params["code"]);
  if (code) {
    query.set("code", code);
  }
  const search = query.toString();
  redirect(search ? `/beta?${search}` : "/beta");
}
