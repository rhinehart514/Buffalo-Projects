import type { DocumentData, Firestore } from "firebase-admin/firestore";

interface QueryState {
  readonly path?: string;
  readonly group?: string;
  readonly filters: readonly {
    field: string;
    operator: string;
    value: string;
  }[];
  readonly order?: { field: string; direction: string };
  readonly limit?: number;
}

export function createFirestoreFixture() {
  const values = new Map<string, DocumentData>();
  const created: Array<{ path: string; data: DocumentData }> = [];
  const updated: Array<{ path: string; data: DocumentData }> = [];
  const deleted: string[] = [];

  const collection = (path: string, parent = null) => {
    const base = query({ path, filters: [] });
    return {
      ...base,
      id: path.split("/").at(-1) ?? "",
      path,
      parent,
      doc: (id: string) => document(`${path}/${id}`),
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
      get: async () => snapshot(path),
      set: async (data: DocumentData) => {
        values.set(path, data);
      },
      update: async (data: DocumentData) => {
        updated.push({ path, data });
        values.set(path, { ...values.get(path), ...data });
      },
      delete: async () => {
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
    };
  };
  function query(state: QueryState) {
    const get = async () => {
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
          const actual = values.get(path)?.[field];
          if (operator === "==") {
            return actual === value;
          }
          if (operator === "array-contains") {
            return Array.isArray(actual) && actual.includes(value);
          }
          throw new Error(`Unsupported fixture query operator: ${operator}`);
        }),
      );
      if (state.order) {
        const { field, direction } = state.order;
        paths.sort((left, right) => {
          const first = values.get(left)?.[field];
          const second = values.get(right)?.[field];
          return (
            (first < second ? -1 : first > second ? 1 : 0) *
            (direction === "desc" ? -1 : 1)
          );
        });
      }
      const docs = paths.slice(0, state.limit).map(snapshot);
      return { docs, empty: docs.length === 0 };
    };
    return {
      get,
      where: (field: string, operator: string, value: string) =>
        query({
          ...state,
          filters: [...state.filters, { field, operator, value }],
        }),
      orderBy: (field: string, direction: string) =>
        query({ ...state, order: { field, direction } }),
      limit: (limit: number) => query({ ...state, limit }),
    };
  }

  const transaction = {
    get: async (target: { get: () => Promise<DocumentData> }) => target.get(),
    create: (target: { path: string }, data: DocumentData) => {
      created.push({ path: target.path, data });
      values.set(target.path, data);
    },
    set: (target: { path: string }, data: DocumentData) => {
      updated.push({ path: target.path, data });
      values.set(target.path, data);
    },
    update: (target: { path: string }, data: DocumentData) => {
      updated.push({ path: target.path, data });
      values.set(target.path, { ...values.get(target.path), ...data });
    },
    delete: (target: { path: string }) => {
      deleted.push(target.path);
      values.delete(target.path);
    },
  };
  // SAFETY: This in-memory implementation covers the Firestore surface used by service tests.
  const db = {
    collection: (name: string) => collection(name),
    collectionGroup: (name: string) => query({ group: name, filters: [] }),
    runTransaction: async <T>(
      operation: (tx: typeof transaction) => Promise<T>,
    ) => operation(transaction),
    getAll: async (...targets: Array<{ path: string }>) =>
      targets.map((target) => snapshot(target.path)),
    batch: () => {
      const pending: Array<() => void> = [];
      return {
        delete: (target: { path: string }) => {
          pending.push(() => transaction.delete(target));
        },
        set: (target: { path: string }, data: DocumentData) => {
          pending.push(() => transaction.set(target, data));
        },
        commit: async () => {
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
    seed: (path: string, data: DocumentData) => values.set(path, data),
  };
}
