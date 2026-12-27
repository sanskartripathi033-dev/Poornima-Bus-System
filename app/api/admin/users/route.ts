import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '@/lib/firebaseAdmin';
import { createUserApiSchema, updateUserApiSchema } from '@/lib/validation';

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

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = createUserApiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid input.' },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const email = input.email.trim().toLowerCase();

  try {
    const user = await adminAuth().createUser({
      email,
      password: input.password,
      emailVerified: true,
      displayName: input.full_name.trim(),
    });

    try {
      await adminDb().collection('profiles').doc(user.uid).set({
        full_name: input.full_name.trim(),
        email,
        role: input.role,
        enrollment_no: input.enrollment_no?.trim() || null,
        department: input.department?.trim() || null,
        phone: input.phone?.trim() || null,
        avatar_url: null,
        is_active: true,
        created_at: FieldValue.serverTimestamp(),
      });
      if (input.role === 'driver') {
        // Authorize the new driver email for the driver console.
        await adminDb().collection('authorized_staff').doc(email).set({
          role: 'driver',
          is_active: true,
          name: input.full_name.trim(),
          added_at: FieldValue.serverTimestamp(),
        });
      }
    } catch (profileError) {
      await adminAuth().deleteUser(user.uid).catch(() => undefined);
      throw profileError;
    }

    return NextResponse.json({ uid: user.uid }, { status: 201 });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'auth/email-already-exists') {
      return NextResponse.json({ error: 'This email is already registered.' }, { status: 409 });
    }
    if (code === 'auth/invalid-password') {
      return NextResponse.json({ error: 'Password must have at least 6 characters.' }, { status: 400 });
    }
    console.error('Admin user create failed:', error);
    return NextResponse.json({ error: 'Could not create user.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = updateUserApiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid input.' },
      { status: 400 }
    );
  }

  const { uid, is_active, ...profileFields } = parsed.data;

  if (uid === auth.caller?.uid && is_active === false) {
    return NextResponse.json({ error: 'You cannot deactivate your own account.' }, { status: 400 });
  }

  try {
    const currentSnap = await adminDb().collection('profiles').doc(uid).get();
    const current = currentSnap.data();

    if (typeof is_active === 'boolean') {
      await adminAuth().updateUser(uid, { disabled: !is_active });
    }

    const updates: Record<string, unknown> = {};
    if (profileFields.full_name !== undefined) updates.full_name = profileFields.full_name.trim();
    if (profileFields.enrollment_no !== undefined) updates.enrollment_no = profileFields.enrollment_no?.trim() || null;
    if (profileFields.department !== undefined) updates.department = profileFields.department?.trim() || null;
    if (profileFields.phone !== undefined) updates.phone = profileFields.phone?.trim() || null;
    if (typeof is_active === 'boolean') updates.is_active = is_active;

    if (Object.keys(updates).length > 0) {
      await adminDb().collection('profiles').doc(uid).update(updates);
    }

    // Keep the driver allowlist entry in sync when a driver is disabled or enabled.
    if (typeof is_active === 'boolean' && current?.role === 'driver') {
      const email = String(current.email || '').toLowerCase();
      if (email) {
        await adminDb()
          .collection('authorized_staff')
          .doc(email)
          .set(
            {
              role: 'driver',
              is_active,
              name: current.full_name || null,
            },
            { merge: true }
          );
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'auth/user-not-found' || code === 'not-found') {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    console.error('Admin user update failed:', error);
    return NextResponse.json({ error: 'Could not update user.' }, { status: 500 });
  }
}
