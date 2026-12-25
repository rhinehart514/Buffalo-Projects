import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
  type AppOptions,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

import { firebaseEmulatorConfig } from "./firebaseEnvironment";

export function firebaseAdminConfiguration(
  env: Readonly<Record<string, string | undefined>>,
) {
  return Object.freeze({
    emulator: firebaseEmulatorConfig(env),
    serviceAccountBase64: env["FIREBASE_SERVICE_ACCOUNT_BASE64"],
    // The server refresh signs in as its own service account, with no key.
    useRuntimeIdentity: env["FIREBASE_ADMIN_ADC"] === "1",
    storageBucket:
      env["NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"]?.trim() || undefined,
  });
}

const configuration = firebaseAdminConfiguration(process.env);

/** Whether the Admin SDK has credentials (or an emulator) to connect with. */
export function isFirebaseAdminConfigured(): boolean {
  return (
    configuration.emulator.enabled ||
    configuration.useRuntimeIdentity ||
    Boolean(configuration.serviceAccountBase64)
  );
}

// The Admin Auth SDK reads these process variables itself, including during
// token verification. Apply its required environment only when first used.
let environmentApplied = false;
function configureAdminEnvironment(): void {
  if (environmentApplied) {
    return;
  }
  const emulator = configuration.emulator;
  for (const [key, value] of Object.entries({
    FIRESTORE_EMULATOR_HOST: emulator.firestoreHost,
    FIREBASE_AUTH_EMULATOR_HOST: emulator.authHost,
    FIREBASE_AUTH_EMULATOR_URL: emulator.authUrl,
    FIREBASE_STORAGE_EMULATOR_HOST: emulator.storageHost,
  })) {
    if (emulator.enabled) {
      process.env[key] = value;
    } else {
      delete process.env[key];
    }
  }
  environmentApplied = true;
}

type AdminServices = {
  auth: Auth;
  db: Firestore;
};

// Get the Firestore instance with `ignoreUndefinedProperties` so optional
// fields left `undefined` (e.g. an unlinked work entry's projectId) are dropped
// rather than throwing "Cannot use undefined as a Firestore value". settings()
// may only be applied once, before first use — on re-init (HMR / repeated
// import) the instance is already configured, so swallow that error.
function firestoreWithSettings(app: App, preferRest = false): Firestore {
  const db = getFirestore(app);
  try {
    db.settings({ ignoreUndefinedProperties: true, preferRest });
  } catch (error) {
    if (
      !(
        error instanceof Error &&
        error.message.startsWith("Firestore has already been initialized.")
      )
    ) {
      throw error;
    }
  }
  return db;
}

const DEFAULT_APP_NAME = "[DEFAULT]";
const PUBLIC_READS_APP_NAME = "public-reads";

function services(app: App): AdminServices {
  return { auth: getAuth(app), db: firestoreWithSettings(app) };
}

function appOptions(): AppOptions {
  const storageBucket = configuration.storageBucket;

  if (configuration.emulator.enabled) {
    return {
      projectId: configuration.emulator.projectId,
      storageBucket,
    };
  }

  if (configuration.useRuntimeIdentity) {
    return { credential: applicationDefault(), storageBucket };
  }

  const base64 = configuration.serviceAccountBase64;
  if (!base64) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is not set");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  ) as ServiceAccount;

  return { credential: cert(serviceAccount), storageBucket };
}

function namedApp(name: string): App {
  configureAdminEnvironment();
  return (
    getApps().find((app) => app.name === name) ??
    (name === DEFAULT_APP_NAME
      ? initializeApp(appOptions())
      : initializeApp(appOptions(), name))
  );
}

/** Hold the App handle so deferred callbacks avoid a second default-app registry lookup. */
function initAdmin(): AdminServices {
  return services(namedApp(DEFAULT_APP_NAME));
}

/**
 * Public read models (Organizations) read over REST: each call is its own
 * HTTP request, so there is no gRPC channel to go stale while Vercel has the
 * function frozen. Organization pages failed for minutes after a thaw, and a
 * snapshot read reported "DEADLINE_EXCEEDED after 441s". It is its own App
 * because REST reports errors by HTTP status (FAILED_PRECONDITION arrives as
 * 3, ALREADY_EXISTS as 10), and code that branches on gRPC codes, like the
 * ship log's missing-index fallback or create() conflicts, stays on adminDb.
 * Callers here treat every failure alike.
 */
function initPublicReadDb(): Firestore {
  // The local emulator has no REST credentials to offer; it stays on gRPC.
  return firestoreWithSettings(
    namedApp(PUBLIC_READS_APP_NAME),
    !configuration.emulator.enabled,
  );
}

let admin: AdminServices | undefined;
let publicReadDb: Firestore | undefined;

function getAdmin(): AdminServices {
  return (admin ??= initAdmin());
}

/**
 * Keep route modules importable before server credentials are available. The
 * first method call still resolves the real Admin service and therefore keeps
 * missing credentials fail-fast at the operation boundary.
 */
function createLazyService<T extends object>(resolve: () => T): T {
  const target = Object.create(null) as T;

  return new Proxy(target, {
    get(currentTarget, property) {
      if (property in currentTarget) {
        return currentTarget[property as keyof T];
      }

      const service = resolve();
      const member = service[property as keyof T];
      if (typeof member !== "function") {
        return member;
      }

      return member.bind(service) as T[keyof T];
    },
  });
}

export const adminAuth = createLazyService<Auth>(() => getAdmin().auth);
export const adminDb = createLazyService<Firestore>(() => getAdmin().db);
export const adminPublicReadDb = createLazyService<Firestore>(
  () => (publicReadDb ??= initPublicReadDb()),
);
