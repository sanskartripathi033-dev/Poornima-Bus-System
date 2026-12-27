'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, SectionHeader, Select } from '@/components/ui';
import { ToastView, errorText, useToast } from '@/components/Toast';
import {
  adminAddStaff,
  adminListStaff,
  adminRemoveStaff,
  AuthorizedStaffItem,
} from '@/lib/adminApi';

export default function StaffPage() {
  return (
    <AuthGuard allow="admin">
      <StaffContent />
    </AuthGuard>
  );
}

function StaffContent() {
  const { toast, show, clear } = useToast();
  const [items, setItems] = useState<AuthorizedStaffItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'driver'>('driver');
  const [name, setName] = useState('');
  const [toRemove, setToRemove] = useState<AuthorizedStaffItem | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await adminListStaff();
      setItems(data);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const sorted = useMemo(
    () => [...items].sort((a, b) => a.email.localeCompare(b.email)),
    [items]
  );

  const add = async () => {
    if (!email.trim()) {
      show('Enter an email address.', 'bad');
      return;
    }
    setSaving(true);
    try {
      await adminAddStaff({ email: email.trim(), role, name: name.trim() || null });
      show(`Authorized ${email.trim()} as ${role}.`);
      setModalOpen(false);
      setEmail('');
      setName('');
      setRole('driver');
      await load();
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const remove = async () => {
    if (!toRemove) return;
    setSaving(true);
    try {
      await adminRemoveStaff(toRemove.email);
      show(`Removed ${toRemove.email} from staff access.`);
      setToRemove(null);
      await load();
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  return (
    <>
      <ToastView toast={toast} onClose={clear} />
      <SectionHeader
        eyebrow="Access control"
        title="Staff access"
        description="Emails listed here can open the admin or driver console. The person must sign in with that email and verify it."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add staff email
          </Button>
        }
      />

      <Card>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div>
            <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">Authorized emails</p>
            <h2 className="text-sm font-bold text-ink">Staff ({sorted.length})</h2>
          </div>
        </div>
        {loading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-5 w-5 animate-spin text-ink" />
          </div>
        ) : sorted.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title="No staff emails yet"
              description="Add an admin or driver email. The account holder must verify their email before access works."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-[0.1em] text-off">
                  <th className="px-5 py-3 font-bold">Email</th>
                  <th className="px-4 py-3 font-bold">Name</th>
                  <th className="px-4 py-3 font-bold">Role</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-5 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sorted.map((item) => (
                  <tr key={item.email} className="hover:bg-canvas/60">
                    <td className="num px-5 py-3 text-xs font-semibold text-ink">{item.email}</td>
                    <td className="px-4 py-3 text-xs text-ink-2">{item.name || '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={item.role === 'admin' ? 'ok' : 'warn'}>{item.role}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={item.is_active ? 'ok' : 'bad'}>{item.is_active ? 'Active' : 'Disabled'}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => setToRemove(item)}>
                          <Trash2 className="h-3.5 w-3.5 text-bad" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add staff email">
        <div className="grid gap-4">
          <Field label="Email address" htmlFor="staff_email">
            <Input
              id="staff_email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@poornima.edu.in"
            />
          </Field>
          <Field label="Role" htmlFor="staff_role">
            <Select
              id="staff_role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'driver')}
            >
              <option value="driver">Driver</option>
              <option value="admin">Admin</option>
            </Select>
          </Field>
          <Field label="Name (optional)" htmlFor="staff_name">
            <Input
              id="staff_name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
            />
          </Field>
        </div>
        <p className="mt-3 text-xs text-ink-2">
          The account holder must already have a Firebase Auth account with this email and a
          verified email. Their profile role will be updated automatically.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={add} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Add
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(toRemove)}
        onClose={() => setToRemove(null)}
        title="Remove staff access"
        widthClass="max-w-md"
      >
        <p className="text-sm text-ink-2">
          Remove <span className="num font-bold text-ink">{toRemove?.email}</span> from staff
          access? Their account will return to the student role.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setToRemove(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={remove} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Remove
          </Button>
        </div>
      </Modal>
    </>
  );
}
