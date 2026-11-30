/** Header trust is tied to the platform, never to a caller-supplied marker alone. */
export function proxyAddress(
  request: Request,
  policy: "first" | "legacy-request" = "first",
): string {
  const first = (value: string | null) => value?.split(",")[0]?.trim() || null;
  if (process.env["VERCEL"] === "1") {
    const vercel = request.headers.get("x-vercel-forwarded-for");
    const vercelAddress = first(vercel);
    if (vercelAddress || (vercel && policy === "legacy-request")) {
      return vercelAddress ?? "anonymous";
    }
    const forwarded = first(request.headers.get("x-forwarded-for"));
    if (forwarded) {
      return forwarded;
    }
    const real = request.headers.get("x-real-ip");
    return (policy === "legacy-request" ? real : first(real)) || "anonymous";
  }
  // Firebase App Hosting runs on Cloud Run (K_SERVICE) behind Google's
  // frontend, which sets x-fah-client-ip and drops any client-sent copy.
  if (process.env["K_SERVICE"]) {
    return first(request.headers.get("x-fah-client-ip")) || "anonymous";
  }
  const cf = request.headers.get("cf-connecting-ip");
  if (process.env["CF_PAGES"] === "1" && cf && request.headers.get("cf-ray")) {
    return (policy === "legacy-request" ? cf.trim() : first(cf)) || "anonymous";
  }
  return "anonymous";
}
