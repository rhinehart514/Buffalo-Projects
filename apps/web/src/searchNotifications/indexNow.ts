/**
 * IndexNow (Bing, Yandex, Seznam, Naver and others share submissions; Google
 * does not take part). The key proves host ownership: the site serves it at
 * INDEXNOW_KEY_PATH, and each submission names that location.
 */
export type Fetch = (
  input: string,
  init: { method: "POST"; headers: Record<string, string>; body: string },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

export const INDEXNOW_BATCH_LIMIT = 10_000;

export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_KEY_ENV = "INDEXNOW_KEY";
export const INDEXNOW_KEY_PATH = "/indexnow-key.txt";

/** The protocol allows 8 to 128 characters of a-z, A-Z, 0-9 and dashes. */
const KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/u;

export function readIndexNowKey(value: string | undefined): string | null {
  const key = value?.trim();
  return key && KEY_PATTERN.test(key) ? key : null;
}

export function indexNowKeyFileResponse(
  configured: string | undefined,
): Response {
  const key = readIndexNowKey(configured);
  return key
    ? new Response(key, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        },
      })
    : new Response("Not found", { status: 404 });
}

export interface IndexNowPayload {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
}

/** One batch for the site's host; other hosts' URLs are dropped. */
export function buildIndexNowPayload(
  urls: readonly string[],
  key: string,
  siteUrl: string,
): IndexNowPayload {
  const site = new URL(siteUrl);
  return {
    host: site.host,
    key,
    keyLocation: `${site.origin}${INDEXNOW_KEY_PATH}`,
    urlList: [
      ...new Set(urls.filter((url) => new URL(url).host === site.host)),
    ].slice(0, INDEXNOW_BATCH_LIMIT),
  };
}

export type KeyFileFetch = (
  url: string,
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/**
 * Submits one batch after checking the live site serves the same key, so a
 * key set locally but not yet deployed costs no rejected submission.
 */
export async function submitIndexNow(
  payload: IndexNowPayload,
  fetchImpl: Fetch,
  fetchKeyFile: KeyFileFetch,
): Promise<{ status: number | null; message: string }> {
  if (payload.urlList.length === 0) {
    return { status: null, message: "no changed URLs" };
  }
  const keyFile = await fetchKeyFile(payload.keyLocation);
  const served = keyFile.ok ? (await keyFile.text()).trim() : null;
  if (served !== payload.key) {
    return {
      status: null,
      message: `${payload.keyLocation} does not serve the configured key (HTTP ${keyFile.status}); set INDEXNOW_KEY in the deployment too`,
    };
  }
  const response = await fetchImpl(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  const body = (await response.text()).slice(0, 300);
  return {
    status: response.status,
    message: response.ok
      ? `accepted ${payload.urlList.length} URLs`
      : `rejected (${response.status}): ${body}`,
  };
}
