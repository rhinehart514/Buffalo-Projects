/**
 * The envelope every public read query returns. `/api/map/objects/[itemId]`
 * serves it as JSON, so its fields are a public shape.
 */
export interface ProjectionEvidence {
  readonly sourceId: string;
  readonly observedAt: string;
  readonly claimIds?: readonly string[];
}

export interface QueryProjection<TKind extends string, TData> {
  readonly contractVersion: "1.0.0";
  readonly id: `${string}.${string}`;
  readonly kind: TKind;
  readonly version: `${number}.${number}.${number}`;
  readonly generatedAt: string;
  readonly scope: { readonly kind: "public" };
  readonly evidence: readonly ProjectionEvidence[];
  readonly data: TData;
}
