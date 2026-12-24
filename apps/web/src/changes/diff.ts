import { isDeepStrictEqual } from "node:util";

/** Named projections of the fields whose changes matter to a reader. */
type FieldProjections<T> = Record<
  string,
  (record: T) => string | number | boolean | object | null
>;

export type FieldChange<P extends FieldProjections<never>> = {
  [F in keyof P & string]: {
    field: F;
    before: ReturnType<P[F]>;
    after: ReturnType<P[F]>;
  };
}[keyof P & string];

export interface RecordChange<T, P extends FieldProjections<T>> {
  key: string;
  /** Differs from `key` when the record was matched through `rekey`. */
  previousKey: string;
  before: T;
  after: T;
  fields: FieldChange<P>[];
}

interface RecordDiff<T, P extends FieldProjections<T>> {
  added: T[];
  removed: T[];
  changed: RecordChange<T, P>[];
}

interface DiffInput<T, P extends FieldProjections<T>> {
  before: readonly T[];
  after: readonly T[];
  key: (record: T) => string;
  /**
   * A second identity for records whose key embeds a changing fact (an event
   * id that contains its date). An unmatched removed record and an unmatched
   * added record are the same record when they are the only two sharing it.
   */
  rekey?: (record: T) => string | null;
  fields: P;
  /** For a field that is words: whether two records' words mean the same. */
  sameMeaning?: Readonly<
    Partial<Record<string, (before: T, after: T) => boolean>>
  >;
}

function indexByKey<T>(
  records: readonly T[],
  key: (record: T) => string,
  side: string,
): Map<string, T> {
  const index = new Map<string, T>();
  for (const record of records) {
    const value = key(record);
    if (index.has(value)) {
      throw new Error(`duplicate key "${value}" in ${side} records`);
    }
    index.set(value, record);
  }
  return index;
}

function groupByRekey<T>(
  records: readonly T[],
  rekey: (record: T) => string | null,
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const record of records) {
    const value = rekey(record);
    if (value !== null) {
      const existing = groups.get(value);
      if (existing) {
        existing.push(record);
      } else {
        groups.set(value, [record]);
      }
    }
  }
  return groups;
}

/**
 * Compares two snapshots of one record type. Pure and order-stable: added and
 * changed follow `after` order, removed follows `before` order.
 */
export function diffRecords<T, P extends FieldProjections<T>>(
  input: DiffInput<T, P>,
): RecordDiff<T, P> {
  const { key, rekey, fields } = input;
  const beforeByKey = indexByKey(input.before, key, "before");
  const afterByKey = indexByKey(input.after, key, "after");

  const pairs: Array<{ before: T; after: T }> = [];
  let added = input.after.filter((record) => {
    const previous = beforeByKey.get(key(record));
    if (previous !== undefined) {
      pairs.push({ before: previous, after: record });
    }
    return previous === undefined;
  });
  let removed = input.before.filter((record) => !afterByKey.has(key(record)));

  if (rekey) {
    const removedGroups = groupByRekey(removed, rekey);
    const addedGroups = groupByRekey(added, rekey);
    const matched = new Set<T>();
    for (const [value, [previous, ...extraRemoved]] of removedGroups) {
      const [next, ...extraAdded] = addedGroups.get(value) ?? [];
      if (
        previous !== undefined &&
        next !== undefined &&
        extraRemoved.length === 0 &&
        extraAdded.length === 0
      ) {
        pairs.push({ before: previous, after: next });
        matched.add(previous).add(next);
      }
    }
    added = added.filter((record) => !matched.has(record));
    removed = removed.filter((record) => !matched.has(record));
  }

  const afterOrder = new Map(
    input.after.map((record, index) => [record, index]),
  );
  const changed = pairs
    .sort(
      (left, right) =>
        (afterOrder.get(left.after) ?? 0) - (afterOrder.get(right.after) ?? 0),
    )
    .flatMap(({ before, after }): RecordChange<T, P>[] => {
      const fieldChanges = Object.entries(fields).flatMap(
        ([field, project]) => {
          const previousValue = project(before);
          const nextValue = project(after);
          const same =
            isDeepStrictEqual(previousValue, nextValue) ||
            input.sameMeaning?.[field]?.(before, after);
          return same
            ? []
            : [{ field, before: previousValue, after: nextValue }];
        },
      ) as FieldChange<P>[];
      const previousKey = key(before);
      const nextKey = key(after);
      return fieldChanges.length === 0 && previousKey === nextKey
        ? []
        : [{ key: nextKey, previousKey, before, after, fields: fieldChanges }];
    });

  return { added, removed, changed };
}
