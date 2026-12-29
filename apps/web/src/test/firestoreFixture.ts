import { z } from "zod";
import {
  FieldValue,
  type DocumentData,
  type Firestore,
} from "firebase-admin/firestore";

interface QueryState {
  readonly path?: string;
  readonly group?: string;
  readonly filters: readonly {
    field: string;
    operator: string;
    value: unknown;
  }[];
  readonly order?: readonly { field: string; direction: string }[];
  readonly after?: readonly string[];
  readonly limit?: number;
  readonly offset?: number;
}

/** Atomic writes and create preconditions; conflicts fail explicitly instead of modeling retries. */
/** The elements of an arrayUnion transform, read the way Firestore applies it. */
function arrayUnionElements(value: FieldValue): unknown[] | null {
  const elements: unknown = Object.getOwnPropertyDescriptor(
    value,
    "elements",
  )?.value;
  return value.constructor.name === "ArrayUnionTransform" &&
    Array.isArray(elements)
    ? elements
    : null;
}

/** A field by its path, dotted into maps the way Firestore reads "route.uid". */
function fieldAt(data: DocumentData | undefined, field: string) {
  return field
    .split(".")
    .reduce<DocumentData | undefined>((value, key) => value?.[key], data);
}

const EVIDENCE =
  /^(projectRecords\/[^/]+)\/record(?:Events|Latest|Sources|Facts)(?:\/|$)/u;

/**
 * A commit that changes a project's evidence replaces the project's mark too
 * (projectRecord/evidenceStore.ts), or what was kept from before it stays on
 * screen. A test that wants a document already there uses `seed`.
 */
function assertMarked(written: readonly string[]) {
  for (const path of written) {
    const project = EVIDENCE.exec(path)?.[1];
    if (project && !written.includes(`${project}/recordState/readings`)) {
      throw new Error(
        `${path} was written without its project's mark: write it with evidenceWriter() in projectRecord/evidenceStore.ts, or seed() it in a test`,
      );
    }
  }
}

export function createFirestoreFixture() {
  const values = new Map<string, DocumentData>();
  const created: Array<{ path: string; data: DocumentData }> = [];
  const updated: Array<{ path: string; data: DocumentData }> = [];
  const deleted: string[] = [];
  let nextId = 0;
  let trips = 0;

  function mergeFields(current: DocumentData | undefined, patch: DocumentData) {
    const next = { ...current };
    for (const [field, value] of Object.entries(patch)) {
      if (value instanceof FieldValue && value.isEqual(FieldValue.delete())) {
        delete next[field];
      } else if (value instanceof FieldValue && arrayUnionElements(value)) {
        const existing: unknown[] = Array.isArray(next[field])
          ? next[field]
          : [];
        const added = (arrayUnionElements(value) ?? []).filter(
          (item) =>
            !existing.some(
              (old) => JSON.stringify(old) === JSON.stringify(item),
            ),
        );
        next[field] = [...existing, ...added];
      } else {
        next[field] = value;
      }
    }
    return next;
  }

  const collection = (path: string, parent = null) => {
    const base = query({ path, filters: [] });
    return {
      ...base,
      id: path.split("/").at(-1) ?? "",
      path,
      parent,
      doc: (id: string) => document(`${path}/${id}`),
      add: async (data: DocumentData) => {
        const ref = document(`${path}/fixture-${++nextId}`);
        await ref.set(data);
        return ref;
      },
    };
  };
  const document = (path: string) => {
    const segments = path.split("/");
    const parentPath = segments.slice(0, -1).join("/");
    const parentDocument =
      segments.length > 2 ? document(segments.slice(0, -2).join("/")) : null;
    const reference = {
      id: segments.at(-1) ?? "",
      path,
      parent: collection(parentPath, parentDocument),
      collection: (name: string) => collection(`${path}/${name}`, reference),
      get: async () => {
        trips += 1;
        return snapshot(path);
      },
      create: async (data: DocumentData) => {
        assertMarked([path]);
        if (values.has(path)) {
          throw new Error(`Fixture create already exists: ${path}`);
        }
        created.push({ path, data });
        values.set(path, data);
      },
      set: async (data: DocumentData, options?: { merge?: boolean }) => {
        assertMarked([path]);
        values.set(
          path,
          options?.merge ? mergeFields(values.get(path), data) : data,
        );
      },
      update: async (data: DocumentData) => {
        assertMarked([path]);
        if (!values.has(path)) {
          throw new Error(`Fixture update missing document: ${path}`);
        }
        updated.push({ path, data });
        values.set(path, mergeFields(values.get(path), data));
      },
      delete: async () => {
        assertMarked([path]);
        values.delete(path);
        deleted.push(path);
      },
    };
    return reference;
  };
  const snapshot = (path: string) => {
    const ref = document(path);
    return {
      exists: values.has(path),
      id: ref.id,
      ref,
      data: () => values.get(path),
      get: (field: string) => fieldAt(values.get(path), field),
    };
  };
  function query(state: QueryState) {
    const get = async () => {
      trips += 1;
      const prefix = state.path ? `${state.path}/` : "";
      let paths = [...values.keys()].filter((path) => {
        if (state.group) {
          return path.split("/").at(-2) === state.group;
        }
        const remainder = path.slice(prefix.length);
        return path.startsWith(prefix) && !remainder.includes("/");
      });
      paths = paths.filter((path) =>
        state.filters.every(({ field, operator, value }) => {
          const actual = fieldAt(values.get(path), field);
          if (operator === "==") {
            return actual === value;
          }
          if (operator === "array-contains") {
            return Array.isArray(actual) && actual.includes(value);
          }
          if (operator === "in") {
            return Array.isArray(value) && value.includes(actual);
          }
          if (RANGE.has(operator)) {
            const both = rangeValues.safeParse([actual, value]);
            if (!both.success) {
              return false;
            }
            const [left, right] = both.data;
            return passes(left < right ? -1 : left > right ? 1 : 0, operator);
          }
          throw new Error(`Unsupported fixture query operator: ${operator}`);
        }),
      );
      if (state.order) {
        const order = state.order;
        /** Where a document sits in the order, one sortable value a field. */
        const placeOf = (path: string): string[] =>
          order.map(({ field }) =>
            field === "__name__"
              ? (path.split("/").at(-1) ?? "")
              : (values.get(path)?.[field] ?? ""),
          );
        const compare = (left: readonly string[], right: readonly string[]) => {
          const at = right.findIndex((value, i) => left[i] !== value);
          return at === -1
            ? 0
            : ((left[at] ?? "") < (right[at] ?? "") ? -1 : 1) *
                (order[at]?.direction === "desc" ? -1 : 1);
        };
        paths.sort((left, right) => compare(placeOf(left), placeOf(right)));
        const { after } = state;
        if (after) {
          paths = paths.filter((path) => compare(placeOf(path), after) > 0);
        }
      }
      const from = state.offset ?? 0;
      const docs = paths
        .slice(from, state.limit === undefined ? undefined : from + state.limit)
        .map(snapshot);
      return { docs, empty: docs.length === 0, size: docs.length };
    };
    return {
      get,
      count: () => ({
        get: async () => {
          const { docs } = await get();
          return { data: () => ({ count: docs.length }) };
        },
      }),
      where: (
        field: string,
        operator: string,
        value: string | readonly string[],
      ) =>
        query({
          ...state,
          filters: [...state.filters, { field, operator, value }],
        }),
      orderBy: (field: string, direction: string) =>
        query({
          ...state,
          order: [...(state.order ?? []), { field, direction }],
        }),
      startAfter: (...after: string[]) => query({ ...state, after }),
      limit: (limit: number) => query({ ...state, limit }),
      offset: (offset: number) => query({ ...state, offset }),
      /** Picking fields only saves bytes; the fixture hands back whole documents. */
      select: () => query(state),
    };
  }

  const transaction = {
    get: async (target: { get: () => Promise<DocumentData> }) => target.get(),
    getAll: async (...targets: Array<{ get: () => Promise<DocumentData> }>) =>
      Promise.all(targets.map((target) => target.get())),
    create: (target: { path: string }, data: DocumentData) => {
      if (values.has(target.path)) {
        throw new Error(`Fixture create already exists: ${target.path}`);
      }
      created.push({ path: target.path, data });
      values.set(target.path, data);
    },
    set: (
      target: { path: string },
      data: DocumentData,
      options?: { merge?: boolean },
    ) => {
      updated.push({ path: target.path, data });
      values.set(
        target.path,
        options?.merge ? mergeFields(values.get(target.path), data) : data,
      );
    },
    update: (target: { path: string }, data: DocumentData) => {
      if (!values.has(target.path)) {
        throw new Error(`Fixture update missing document: ${target.path}`);
      }
      updated.push({ path: target.path, data });
      values.set(target.path, mergeFields(values.get(target.path), data));
    },
    delete: (target: { path: string }) => {
      deleted.push(target.path);
      values.delete(target.path);
    },
  };
  // SAFETY: This in-memory implementation covers the Firestore surface used by service tests.
  const db = {
    collection: (name: string) => collection(name),
    doc: (path: string) => document(path),
    collectionGroup: (name: string) => query({ group: name, filters: [] }),
    runTransaction: async <T>(
      operation: (tx: typeof transaction) => Promise<T>,
    ) => {
      const pending: Array<() => void> = [];
      const written: string[] = [];
      const reads = new Map<string, DocumentData | undefined>();
      const tx: typeof transaction = {
        get: async (target) => {
          if (pending.length) {
            throw new Error(
              "Fixture transactions require all reads before writes",
            );
          }
          const value = await target.get();
          if (value.ref?.path) {
            reads.set(value.ref.path, values.get(value.ref.path));
          }
          return value;
        },
        // A trailing field mask only saves bytes, like select().
        getAll: async (...targets) =>
          Promise.all(targets.filter((target) => "path" in target).map(tx.get)),
        create: (target, data) => {
          written.push(target.path);
          pending.push(() => transaction.create(target, data));
        },
        set: (target, data, options) => {
          written.push(target.path);
          pending.push(() => transaction.set(target, data, options));
        },
        update: (target, data) => {
          written.push(target.path);
          pending.push(() => transaction.update(target, data));
        },
        delete: (target) => {
          written.push(target.path);
          pending.push(() => transaction.delete(target));
        },
      };
      const result = await operation(tx);
      assertMarked(written);
      if ([...reads].some(([path, value]) => values.get(path) !== value)) {
        throw new Error(
          "Fixture transaction conflict; retry semantics require the Firestore emulator",
        );
      }
      const before = new Map(values);
      const counts = [created.length, updated.length, deleted.length];
      try {
        for (const apply of pending) {
          apply();
        }
      } catch (error) {
        values.clear();
        for (const [path, value] of before) {
          values.set(path, value);
        }
        created.length = counts[0]!;
        updated.length = counts[1]!;
        deleted.length = counts[2]!;
        throw error;
      }
      return result;
    },
    getAll: async (...targets: Array<{ path: string } | { fieldMask: [] }>) => {
      trips += 1;
      return targets.flatMap((target) =>
        "path" in target ? [snapshot(target.path)] : [],
      );
    },
    },
    /** A document and everything stored under it. */
    recursiveDelete: async (target: { path: string }) => {
      assertMarked([target.path]);
      for (const path of [...values.keys()]) {
        if (path === target.path || path.startsWith(`${target.path}/`)) {
          values.delete(path);
          deleted.push(path);
        }
      }
    },
    batch: () => {
      const pending: Array<() => void> = [];
      const written: string[] = [];
      return {
        delete: (target: { path: string }) => {
          written.push(target.path);
          pending.push(() => transaction.delete(target));
        },
        set: (
          target: { path: string },
          data: DocumentData,
          options?: { merge?: boolean },
        ) => {
          written.push(target.path);
          pending.push(() => transaction.set(target, data, options));
        },
        update: (target: { path: string }, data: DocumentData) => {
          written.push(target.path);
          pending.push(() => transaction.update(target, data));
        },
        commit: async () => {
          assertMarked(written);
          for (const apply of pending) {
            apply();
          }
        },
      };
    },
  } as Firestore;

  return {
    db,
    values,
    created,
    updated,
    deleted,
    /** Round trips so far: one a document or query, one a getAll of any size. */
    trips: () => trips,
    seed: (path: string, data: DocumentData) => values.set(path, data),
  };
}

const RANGE = new Set(["<", "<=", ">", ">="]);

/** Firestore's range filters compare two strings or two numbers; mixed types never match. */
const rangeValues = z.union([
  z.tuple([z.string(), z.string()]),
  z.tuple([z.number(), z.number()]),
]);

function passes(compared: number, operator: string): boolean {
  if (operator === "<") {
    return compared < 0;
  }
  if (operator === "<=") {
    return compared <= 0;
  }
  if (operator === ">") {
    return compared > 0;
  }
  return compared >= 0;
}
