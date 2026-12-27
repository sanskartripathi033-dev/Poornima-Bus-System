import { auth } from './firebase';

async function adminRequest(method: 'POST' | 'PATCH', body: unknown): Promise<Response> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');
  const token = await user.getIdToken();
  return fetch('/api/admin/users', {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}

async function readResponse(res: Response): Promise<Record<string, unknown>> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status}).`);
  }
  return data;
}

export interface AuthorizedStaffItem {
  email: string;
  role: 'admin' | 'driver';
  is_active: boolean;
  name: string | null;
}

export async function adminListStaff(): Promise<AuthorizedStaffItem[]> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');
  const token = await user.getIdToken();
  const r = await fetch('/api/admin/staff', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await readResponse(r);
  return (data.items as AuthorizedStaffItem[]) || [];
}

export async function adminAddStaff(payload: {
  email: string;
  role: 'admin' | 'driver';
  name?: string | null;
  is_active?: boolean;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');
  const token = await user.getIdToken();
  const res = await fetch('/api/admin/staff', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  await readResponse(res);
}

export async function adminRemoveStaff(email: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');
  const token = await user.getIdToken();
  const res = await fetch('/api/admin/staff', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email }),
  });
  await readResponse(res);
}

export async function adminCreateUser(payload: {
  role: 'driver' | 'student';
  full_name: string;
  email: string;
  password: string;
  enrollment_no?: string;
  department?: string;
  phone?: string;
}): Promise<{ uid: string }> {
  const res = await adminRequest('POST', payload);
  const data = await readResponse(res);
  return { uid: String(data.uid) };
}

export async function adminUpdateUser(payload: {
  uid: string;
  is_active?: boolean;
  full_name?: string;
  enrollment_no?: string | null;
  department?: string | null;
  phone?: string | null;
}): Promise<void> {
  const res = await adminRequest('PATCH', payload);
  await readResponse(res);
}
