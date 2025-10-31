import { initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
};

async function purgePublicDirectory(): Promise<void> {
  if (!firebaseConfig.projectId) {
    console.error('Missing Firebase configuration.');
    process.exit(1);
  }

  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);

  const snapshot = await getDocs(collection(db, 'public_projects'));
  for (const document of snapshot.docs) {
    const data = document.data();
    const hasPrivateFields =
      data.bmcData || data.journal || data.pivots || data.documents;
    if (hasPrivateFields) {
      console.log(`Purging ${document.id}`);
      await deleteDoc(doc(db, 'public_projects', document.id));
    }
  }

  console.log('Purge complete');
}

purgePublicDirectory().catch((error) => {
  console.error(error);
  process.exit(1);
});
