import {
  INDEXNOW_KEY_ENV,
  indexNowKeyFileResponse,
} from "@/searchNotifications/indexNow";

/** IndexNow ownership proof; 404 until INDEXNOW_KEY is set in the deployment. */
export const dynamic = "force-dynamic";

export function GET(): Response {
  return indexNowKeyFileResponse(process.env[INDEXNOW_KEY_ENV]);
}
