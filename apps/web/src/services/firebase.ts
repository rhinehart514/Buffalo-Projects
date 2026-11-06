import {
  getStorage,
  connectStorageEmulator,
  type FirebaseStorage,
} from "firebase/storage";

import {
  firebaseApp,
  isFirebaseConfigured,
  useEmulator,
} from "./firebaseClientApp";
import { firebaseEmulatorConfig } from "./firebaseEnvironment";

export const storage: FirebaseStorage | null = isFirebaseConfigured
  ? getStorage(firebaseApp())
  : null;
if (storage && useEmulator) {
  const emulator = firebaseEmulatorConfig(process.env);
  connectStorageEmulator(
    storage,
    emulator.storageHostname,
    emulator.storagePort,
  );
}
