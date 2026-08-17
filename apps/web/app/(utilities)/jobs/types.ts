export interface JobsSourceImage {
  localPath: string;
  alt: string;
  kind: string;
  provenance: string;
  sourceUrl: string;
  uncertainty: string;
}

export interface JobsLedgerItem {
  id: string;
  detailPath: string;
  sourceId: string;
  title: string;
  employer: string;
  location: string | null;
  pay: string | null;
  deadline: string | null;
  applicationUrl: string | null;
  sourceUrl: string | null;
  sourceName: string;
  sourceTier: string;
  sector: string;
  opportunityKind: string;
  checkedAt: string;
  image: JobsSourceImage | null;
}

export interface JobsCoverage {
  activePostingCount: number;
  seedPostingCount: number;
  sourceReportedPostingCount: number;
  cachedPostingCount: number;
  healthySourceCount: number;
  staleSourceCount: number;
  quarantinedSourceCount: number;
  failedSourceCount: number;
  cacheReadStatus: "healthy" | "empty" | "failed";
  readAt: string;
}

export interface JobsFacet {
  value: string;
  count: number;
}

export interface JobsFilters {
  query: string;
  sector: string;
  kind: string;
  limit: number;
}
