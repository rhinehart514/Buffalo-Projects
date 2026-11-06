import { NextResponse } from "next/server";

/** Framework JSON preserves the existing cookies and wire serialization. */
export function jsonResponse<T>(body: T, init?: ResponseInit): NextResponse<T> {
  return NextResponse.json(body, init);
}

export function redirectResponse(
  url: string | URL,
  init?: number | ResponseInit,
): NextResponse {
  return NextResponse.redirect(url, init);
}

/** The owned-record APIs deliberately include both private caching and nosniff. */
export function buildJson<T>(data: T, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function httpResponse(
  body?: BodyInit | null,
  init?: ResponseInit,
): Response {
  return new Response(body, init);
}

export function nextResponse(
  body?: BodyInit | null,
  init?: ResponseInit,
): NextResponse {
  return new NextResponse(body, init);
}

export function responseDecorator(policyHeaders: HeadersInit) {
  return (response: Response): Response => {
    const headers = new Headers(response.headers);
    new Headers(policyHeaders).forEach((value, name) =>
      headers.set(name, value),
    );
    return httpResponse(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}
