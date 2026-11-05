import { z } from "zod";

export const firebaseConfigSchema = z.object({
  apiKey: z.string().min(1, "Firebase API key is required"),
  authDomain: z.string().min(1, "Firebase auth domain is required"),
  projectId: z.string().min(1, "Firebase project ID is required"),
  storageBucket: z.string().min(1, "Firebase storage bucket is required"),
  messagingSenderId: z
    .string()
    .min(1, "Firebase messaging sender ID is required"),
  appId: z.string().min(1, "Firebase app ID is required"),
  measurementId: z.string().optional(),
});

export type FirebaseClientConfig = z.infer<typeof firebaseConfigSchema>;

const firebaseEmulatorProjectId = "demo-buffalo";

const firebaseEmulatorDefaults: FirebaseClientConfig = {
  apiKey: "demo-api-key",
  authDomain: `${firebaseEmulatorProjectId}.firebaseapp.com`,
  projectId: firebaseEmulatorProjectId,
  storageBucket: `${firebaseEmulatorProjectId}.appspot.com`,
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:demo",
  measurementId: "",
};

export function isFirebaseEmulatorFlagEnabled(
  value: string | undefined,
): boolean {
  return ["1", "true", "yes", "on"].includes(value?.trim().toLowerCase() ?? "");
}

export function firebaseEmulatorConfig(
  env: Readonly<Record<string, string | undefined>>,
) {
  const enabled = isFirebaseEmulatorFlagEnabled(
    env["NEXT_PUBLIC_FIREBASE_EMULATOR"],
  );
  const settings = enabled ? env : {};
  const authUrl =
    settings["FIREBASE_AUTH_EMULATOR_URL"] ||
    `http://${settings["FIREBASE_AUTH_EMULATOR_HOST"] || "localhost:9099"}`;
  const authHost = new URL(authUrl).host;
  const storageHost =
    settings["FIREBASE_STORAGE_EMULATOR_HOST"] || "localhost:9199";
  const storageUrl = new URL(`http://${storageHost}`);
  return Object.freeze({
    enabled,
    projectId:
      env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] || firebaseEmulatorProjectId,
    firestoreHost: settings["FIRESTORE_EMULATOR_HOST"] || "localhost:8180",
    authUrl,
    authHost,
    storageHost,
    storageHostname: storageUrl.hostname,
    storagePort: Number(storageUrl.port) || 9199,
  });
}

export function resolveFirebaseClientConfig(
  config: FirebaseClientConfig,
  emulator: boolean,
): FirebaseClientConfig {
  if (!emulator) {
    return config;
  }
  const projectId = config.projectId || firebaseEmulatorDefaults.projectId;
  return {
    apiKey: config.apiKey || firebaseEmulatorDefaults.apiKey,
    authDomain: config.authDomain || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: config.storageBucket || `${projectId}.appspot.com`,
    messagingSenderId:
      config.messagingSenderId || firebaseEmulatorDefaults.messagingSenderId,
    appId: config.appId || firebaseEmulatorDefaults.appId,
    measurementId:
      config.measurementId || firebaseEmulatorDefaults.measurementId,
  };
}

export const firebaseClientEnvironmentKeys = {
  apiKey: "NEXT_PUBLIC_FIREBASE_API_KEY",
  authDomain: "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  projectId: "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  storageBucket: "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  messagingSenderId: "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  appId: "NEXT_PUBLIC_FIREBASE_APP_ID",
} as const satisfies Record<
  Exclude<keyof FirebaseClientConfig, "measurementId">,
  string
>;
