import type {
  CollectionReference,
  Query,
  DocumentData,
  QuerySnapshot,
} from "firebase-admin/firestore";

const FIRESTORE_IN_LIMIT = 30;

/**
 * Chunks an array of IDs and runs parallel Firestore 'in' queries,
 * merging all results. Works around the 30-item limit on 'in' clauses.
 */
export async function batchGetByIds<T = DocumentData>(
  collection: CollectionReference<T>,
  ids: string[],
): Promise<QuerySnapshot<T>["docs"]> {
  if (ids.length === 0) {
    return [];
  }

  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += FIRESTORE_IN_LIMIT) {
    chunks.push(ids.slice(i, i + FIRESTORE_IN_LIMIT));
  }

  const results = await Promise.all(
    chunks.map((chunk) =>
      collection.where("__name__", "in", chunk).get(),
    ),
  );

  return results.flatMap((r) => r.docs);
}

/**
 * Like batchGetByIds but allows chaining additional query constraints.
 * The queryBuilder receives a query scoped to each chunk and should add
 * any additional where/orderBy clauses.
 */
export async function batchQueryByIds<T = DocumentData>(
  collection: CollectionReference<T>,
  ids: string[],
  queryBuilder: (query: Query<T>) => Query<T>,
): Promise<QuerySnapshot<T>["docs"]> {
  if (ids.length === 0) {
    return [];
  }

  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += FIRESTORE_IN_LIMIT) {
    chunks.push(ids.slice(i, i + FIRESTORE_IN_LIMIT));
  }

  const results = await Promise.all(
    chunks.map((chunk) => {
      const baseQuery = collection.where("__name__", "in", chunk);
      return queryBuilder(baseQuery).get();
    }),
  );

  return results.flatMap((r) => r.docs);
}
