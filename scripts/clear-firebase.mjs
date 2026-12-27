/**
 * Delete old PU DigiBus users from Firebase.
 *
 * Usage:
 *   1. Firebase Console -> open project "pu-buslink" -> Project Settings
 *      -> Service accounts -> Generate new private key.
 *   2. Save the file in the project root as: serviceAccountKey.json
 *   3. Run: npm run clear-firebase
 *      Or, to also delete routes, buses, and alerts:
 *      npm run clear-firebase -- --all
 *
 * This script deletes:
 *   - All Firebase Authentication users (email/password and Google).
 *   - All documents in the Firestore "users" collection.
 *   - With --all: all documents in "routes", "buses", and "alerts".
 */

import { createSign } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function readExpectedProject() {
  try {
    const env = readFileSync('.env.local', 'utf8');
    const match = env.match(/^NEXT_PUBLIC_FIREBASE_PROJECT_ID=(.+)$/m);
    if (match) return match[1].trim();
  } catch {
    // Fall back to the project used in lib/firebase.ts
  }
  return 'pu-buslink';
}

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

// The local computer clock can be different from Google server time.
// A wrong clock makes Google reject the login token.
// This reads the Google server time and uses it for the token.
async function getServerTimeOffsetSeconds() {
  try {
    const res = await fetch('https://oauth2.googleapis.com/token', { method: 'HEAD' });
    const dateHeader = res.headers.get('date');
    if (dateHeader) {
      return Math.round((Date.parse(dateHeader) - Date.now()) / 1000);
    }
  } catch {
    // Use local time if the server date cannot be read.
  }
  return 0;
}

async function createTimeSafeCredential(serviceAccount) {
  const offsetSeconds = await getServerTimeOffsetSeconds();
  if (Math.abs(offsetSeconds) > 120) {
    console.warn(`Local clock differs from Google time by ${offsetSeconds} seconds. Using Google time for the token.`);
  }

  const tokenUri = serviceAccount.token_uri || 'https://oauth2.googleapis.com/token';
  const scope = [
    'https://www.googleapis.com/auth/cloud-platform',
    'https://www.googleapis.com/auth/firebase',
    'https://www.googleapis.com/auth/datastore',
    'https://www.googleapis.com/auth/identitytoolkit',
  ].join(' ');

  let cached = null;

  return {
    async getAccessToken() {
      const now = Math.floor(Date.now() / 1000) + offsetSeconds;
      if (cached && cached.expiresAt > now + 60) {
        return cached.token;
      }

      const header = base64url(JSON.stringify({
        alg: 'RS256',
        typ: 'JWT',
        kid: serviceAccount.private_key_id,
      }));
      const payload = base64url(JSON.stringify({
        iss: serviceAccount.client_email,
        scope,
        aud: tokenUri,
        iat: now,
        exp: now + 3600,
      }));

      const signer = createSign('RSA-SHA256');
      signer.update(`${header}.${payload}`);
      const signature = signer.sign(serviceAccount.private_key).toString('base64url');
      const assertion = `${header}.${payload}.${signature}`;

      const res = await fetch(tokenUri, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(`Could not get Google token: ${data.error_description || data.error || res.status}`);
      }

      const expiresIn = Number(data.expires_in) || 3600;
      const token = { access_token: data.access_token, expires_in: expiresIn };
      cached = { token, expiresAt: now + expiresIn };
      return token;
    },
  };
}

const args = process.argv.slice(2);
const clearAll = args.includes('--all');
const keyArg = args.find((arg) => !arg.startsWith('--'));
const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || keyArg || 'serviceAccountKey.json';

if (!existsSync(keyPath)) {
  console.error(`\nService account key not found: ${keyPath}`);
  console.error('Download the key from Firebase Console -> project "pu-buslink" -> Project Settings -> Service accounts.');
  console.error('Save it as serviceAccountKey.json in the project root, then run this script again.\n');
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
const expectedProject = process.env.FIREBASE_PROJECT_ID || readExpectedProject();

if (serviceAccount.project_id !== expectedProject) {
  console.error('\nWrong service account key file.');
  console.error(`  Key project:       ${serviceAccount.project_id}`);
  console.error(`  Website project:   ${expectedProject}`);
  console.error('\nOpen Firebase Console and select project "pu-buslink".');
  console.error('Then: Project Settings -> Service accounts -> Generate new private key.');
  console.error('Replace serviceAccountKey.json with the new file and run this script again.\n');
  process.exit(1);
}

initializeApp({
  credential: await createTimeSafeCredential(serviceAccount),
  projectId: serviceAccount.project_id,
});

const auth = getAuth();
const db = getFirestore();

async function deleteAllAuthUsers() {
  let nextPageToken;
  let deleted = 0;
  let failed = 0;

  do {
    const result = await auth.listUsers(1000, nextPageToken);
    const uids = result.users.map((user) => user.uid);

    if (uids.length > 0) {
      const deleteResult = await auth.deleteUsers(uids);
      deleted += deleteResult.successCount;
      failed += deleteResult.failureCount;
      for (const failure of deleteResult.errors) {
        console.error(`  Could not delete ${failure.index}: ${failure.error.message}`);
      }
    }

    nextPageToken = result.pageToken;
  } while (nextPageToken);

  console.log(`Deleted ${deleted} Firebase Auth users${failed ? ` (${failed} failed)` : ''}.`);
}

async function clearCollection(name) {
  let deleted = 0;

  while (true) {
    const snap = await db.collection(name).limit(500).get();
    if (snap.empty) break;

    const batch = db.batch();
    snap.docs.forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
    deleted += snap.size;
  }

  console.log(`Deleted ${deleted} documents from "${name}".`);
}

console.log(`Using Firebase project: ${serviceAccount.project_id}`);
await deleteAllAuthUsers();

if (clearAll) {
  for (const collection of [
    'profiles',
    'authorized_staff',
    'buses',
    'routes',
    'stops',
    'bus_passes',
    'live_locations',
    'daily_announcements',
    'daily_dispatches',
    'verification_logs',
  ]) {
    await clearCollection(collection);
  }
}

console.log(clearAll ? 'Firebase reset complete.' : 'User cleanup complete.');
console.log('Now register a new account in the app: http://localhost:3000/signup');
