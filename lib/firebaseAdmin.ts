import { cert, getApps, initializeApp, App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

function loadServiceAccount(): Record<string, unknown> | null {
  const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (rawEnv) {
    try {
      return JSON.parse(rawEnv);
    } catch {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON.');
    }
  }

  const envPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const candidates = [
    envPath,
    path.join(process.cwd(), 'serviceAccountKey.json'),
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return JSON.parse(readFileSync(candidate, 'utf8'));
    }
  }
  return null;
}

export function getAdminApp(): App {
  if (getApps().length > 0) return getApps()[0];

  const serviceAccount = loadServiceAccount();
  if (!serviceAccount) {
    throw new Error(
      'Firebase Admin credentials not found. Set FIREBASE_SERVICE_ACCOUNT_KEY or add serviceAccountKey.json to the project root.'
    );
  }

  const projectId =
    (serviceAccount.project_id as string | undefined) ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  return initializeApp({
    credential: cert(serviceAccount as Parameters<typeof cert>[0]),
    projectId,
  });
}

export const adminAuth = () => getAuth(getAdminApp());
export const adminDb = () => getFirestore(getAdminApp());
