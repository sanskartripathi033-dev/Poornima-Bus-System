/**
 * Publish firestore.rules to the pu-buslink Firebase project.
 *
 * Usage (from the project root):
 *   node scripts/deploy-rules.mjs
 *
 * Requires serviceAccountKey.json in the project root (same key as clear-firebase).
 * Uses the Firebase Rules REST API, so it also works when the computer clock is wrong.
 */

import { createSign } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

// The local computer clock can be different from Google server time.
// A wrong clock makes Google reject the login token.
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

async function getAccessToken(serviceAccount) {
  const offsetSeconds = await getServerTimeOffsetSeconds();
  if (Math.abs(offsetSeconds) > 120) {
    console.warn(`Local clock differs from Google time by ${offsetSeconds} seconds. Using Google time for the token.`);
  }

  const tokenUri = serviceAccount.token_uri || 'https://oauth2.googleapis.com/token';
  const now = Math.floor(Date.now() / 1000) + offsetSeconds;

  const header = base64url(JSON.stringify({
    alg: 'RS256',
    typ: 'JWT',
    kid: serviceAccount.private_key_id,
  }));
  const payload = base64url(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: [
      'https://www.googleapis.com/auth/cloud-platform',
      'https://www.googleapis.com/auth/firebase',
    ].join(' '),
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
  return data.access_token;
}

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || 'serviceAccountKey.json';

if (!existsSync(keyPath)) {
  console.error(`\nService account key not found: ${keyPath}`);
  console.error('Download the key from Firebase Console -> project "pu-buslink" -> Project Settings -> Service accounts.');
  console.error('Save it as serviceAccountKey.json in the project root, then run this script again.\n');
  process.exit(1);
}

if (!existsSync('firestore.rules')) {
  console.error('\nfirestore.rules not found in the project root.\n');
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
const projectId = serviceAccount.project_id;
const rulesContent = readFileSync('firestore.rules', 'utf8');
const baseUrl = 'https://firebaserules.googleapis.com/v1';

console.log(`Using Firebase project: ${projectId}`);

const token = await getAccessToken(serviceAccount);
const authHeaders = { Authorization: `Bearer ${token}` };

// 1. Validate the rules first (skipped when the key has no permission for :test).
const testRes = await fetch(`${baseUrl}/projects/${projectId}:test`, {
  method: 'POST',
  headers: { ...authHeaders, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    source: { files: [{ name: 'firestore.rules', content: rulesContent }] },
  }),
});
if (testRes.status === 403) {
  console.log('Syntax check is not allowed for this key. Firebase validates the rules when they are published.');
} else {
  const testData = await testRes.json().catch(() => ({}));
  if (!testRes.ok) {
    const details = testData.error?.details?.[0]?.errors?.map((e) => `${e.location?.line}: ${e.description}`).join('\n') || '';
    console.error(`\nRules are not valid: ${testData.error?.message || testRes.status}`);
    if (details) console.error(details);
    process.exit(1);
  }
  const issues = testData.issues || [];
  if (issues.length > 0) {
    console.error('\nRules have syntax errors:');
    for (const issue of issues) {
      console.error(`  line ${issue.sourcePosition?.line || '?'}: ${issue.description}`);
    }
    process.exit(1);
  }
  console.log('Rules syntax check passed.');
}

// 2. Create a new ruleset.
const createRes = await fetch(`${baseUrl}/projects/${projectId}/rulesets`, {
  method: 'POST',
  headers: { ...authHeaders, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    source: { files: [{ name: 'firestore.rules', content: rulesContent }] },
  }),
});
const created = await createRes.json().catch(() => ({}));
if (!createRes.ok) {
  console.error(`\nCould not create ruleset: ${created.error?.message || createRes.status}`);
  process.exit(1);
}
console.log(`Created ruleset: ${created.name}`);

// 3. Point the "cloud.firestore" release at the new ruleset.
const releaseName = `projects/${projectId}/releases/cloud.firestore`;
const patchRes = await fetch(`${baseUrl}/${releaseName}`, {
  method: 'PATCH',
  headers: { ...authHeaders, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    release: { name: releaseName, rulesetName: created.name },
  }),
});

if (patchRes.ok) {
  console.log('Published rules to the cloud.firestore release.');
} else if (patchRes.status === 404) {
  // Release does not exist yet: create it.
  const newReleaseRes = await fetch(`${baseUrl}/projects/${projectId}/releases`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: releaseName, rulesetName: created.name }),
  });
  const newRelease = await newReleaseRes.json().catch(() => ({}));
  if (!newReleaseRes.ok) {
    console.error(`\nCould not create release: ${newRelease.error?.message || newReleaseRes.status}`);
    process.exit(1);
  }
  console.log('Created release and published rules.');
} else {
  const e = await patchRes.json().catch(() => ({}));
  console.error(`\nCould not publish release: ${e.error?.message || patchRes.status}`);
  process.exit(1);
}

console.log('Done. Firestore rules are live.');
