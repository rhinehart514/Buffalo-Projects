export interface PersonSummary {
  id: string;
  name: string;
  collector: string;
  organization: string;
  role: string;
  location: string;
  regional_tie: string;
  evidence_date: string;
  observed_at: string;
  claimCount: number;
}
export interface IndexedPerson extends PersonSummary {
  searchFields: Record<string, string>;
}
export interface PersonDetail {
  id: string;
  record: Record<string, unknown>;
  observations: Record<string, unknown>[];
  relationships: Record<string, unknown>[];
  claims: {
    provider: string;
    predicate: string;
    value: unknown;
    observed: number;
    url: string;
    sha256: string;
  }[];
}
export interface Manifest {
  schemaVersion: number;
  version: string;
  createdAt: string;
  counts: Record<string, number>;
  collectors: Record<string, number>;
  files: Record<string, { sha256: string; bytes: number; chunks: number }>;
}
export interface SearchResult {
  ranking?: {
    model: string;
    candidateCount: number;
    reviewed: number;
    cached: boolean;
  };
  people: (PersonSummary & {
    matchedFields: string[];
    assessment?: {
      relevance: "strong" | "partial" | "insufficient";
      confidence: number;
      field: string;
      excerpt: string;
    };
  })[];
  total: number;
  page: number;
  pageSize: number;
  snapshot: Pick<Manifest, "version" | "createdAt" | "counts" | "collectors">;
}
