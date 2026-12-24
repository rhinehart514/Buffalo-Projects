import { listStructuredData } from "../../_components/topicData";

import { answersJsonLd } from "@/events/hubPages";
import type { EventAnswer } from "@/events/pageText";
import type { EventListRow } from "@/events/topicPages";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";

/**
 * CollectionPage, ItemList, and breadcrumbs, plus Event JSON-LD for the
 * soonest listings and the quick answers as an FAQPage.
 */
export function holidayStructuredData({
  path,
  name,
  description,
  crumbs,
  rows,
  events,
  answers,
}: {
  path: string;
  name: string;
  description: string;
  crumbs: readonly { name: string; path: string }[];
  rows: readonly EventListRow[];
  events: readonly object[];
  answers: readonly EventAnswer[];
}) {
  const list = listStructuredData({ path, name, description, crumbs, rows });
  return {
    ...list,
    "@graph": [
      ...list["@graph"],
      ...events,
      ...(answers.length > 0
        ? [answersJsonLd(answers, `${SITE_URL}${path}`)]
        : []),
    ],
  };
}
