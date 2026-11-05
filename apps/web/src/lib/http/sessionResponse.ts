import { noStoreJson } from "./noStoreJson";

export function sessionCookieResponse(active: boolean) {
  const response = noStoreJson({ ok: true });
  response.cookies.set("buffalo-auth", active ? "1" : "", {
    path: "/",
    maxAge: active ? 60 * 60 * 24 * 30 : 0,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });
  return response;
}
