/** Some established admin endpoints conceal failed authorization behind 401. */
export function adminRejectionStatus(
  request: Request,
  policy: "unauthorized" | "credential-present",
): 401 | 403 {
  return policy === "credential-present" && request.headers.has("Authorization")
    ? 403
    : 401;
}
