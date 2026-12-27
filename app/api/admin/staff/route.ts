import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';

interface AdminCaller {
  uid: string;
}

async function requireAdmin(request: Request): Promise<{ caller?: AdminCaller; error?: NextResponse }> {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) {
    return { error: NextResponse.json({ error: 'Missing auth token.' }, { status: 401 }) };
  }
  try {
    const decoded = await adminAuth().verifyIdToken(token, true);
    if (!decoded.email_verified) {
      return { error: NextResponse.json({ error: 'Email is not verified.' }, { status: 403 }) };
    }
    const email = (decoded.email || '').toLowerCase();
    const [snap, staffSnap] = await Promise.all([
      adminDb().collection('profiles').doc(decoded.uid).get(),
      email ? adminDb().collection('authorized_staff').doc(email).get() : Promise.resolve(null),
    ]);
    const profile = snap.data();
    const staff = staffSnap?.data();
    if (
      !profile ||
      profile.role !== 'admin' ||
      profile.is_active === false ||
      !staff ||
      staff.role !== 'admin' ||
      staff.is_active === false
    ) {
      return { error: NextResponse.json({ error: 'Admin access is required.' }, { status: 403 }) };
    }
    return { caller: { uid: decoded.uid } };
  } catch {
    return { error: NextResponse.json({ error: 'Invalid or expired auth token.' }, { status: 401 }) };
  }
}

async function syncProfileRole(email: string, role: 'admin' | 'driver' | 'student', isActive: boolean) {
  const snap = await adminDb().collection('profiles').where('email', '==', email).limit(1).get();
  if (snap.empty) return;
  const doc = snap.docs[0];
  await doc.ref.update({ role, is_active: isActive });
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const snap = await adminDb().collection('authorized_staff').get();
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        email: d.id,
        role: data.role === 'admin' ? 'admin' : 'driver',
        is_active: data.is_active !== false,
        name: typeof data.name === 'string' ? data.name : null,
      };
    });
    items.sort((a, b) => a.email.localeCompare(b.email));
    return NextResponse.json({ items });
  } catch (error) {
    console.error('Staff list failed:', error);
    return NextResponse.json({ error: 'Could not load staff list.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const email = String((body as { email?: unknown })?.email || '').trim().toLowerCase();
  const role = (body as { role?: unknown })?.role;
  const name = String((body as { name?: unknown })?.name || '').trim() || null;
  const isActive = (body as { is_active?: unknown })?.is_active;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (role !== 'admin' && role !== 'driver') {
    return NextResponse.json({ error: 'Role must be admin or driver.' }, { status: 400 });
  }

  const active = typeof isActive === 'boolean' ? isActive : true;

  try {
    await adminDb().collection('authorized_staff').doc(email).set(
      {
        role,
        is_active: active,
        name,
        added_at: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    await syncProfileRole(email, role, active);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Staff add failed:', error);
    return NextResponse.json({ error: 'Could not add staff email.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const email = String((body as { email?: unknown })?.email || '').trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: 'Email is required.' }, { status: 400 });
  }

  try {
    await adminDb().collection('authorized_staff').doc(email).delete();
    await syncProfileRole(email, 'student', true);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Staff remove failed:', error);
    return NextResponse.json({ error: 'Could not remove staff email.' }, { status: 500 });
  }
}