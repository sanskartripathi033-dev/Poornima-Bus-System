'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Edit2,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  SectionHeader,
  Select,
} from '@/components/ui';
import { ToastView, errorText, useToast } from '@/components/Toast';
import {
  addPass,
  deletePass,
  subscribeAllPasses,
  subscribeBuses,
  subscribeProfiles,
  subscribeRoutes,
  subscribeStops,
  updatePass,
} from '@/lib/firestore';
import { adminCreateUser, adminUpdateUser } from '@/lib/adminApi';
import {
  Bus,
  BusPass,
  BusRoute,
  BusStop,
  Profile,
  ValidityStatus,
  VALIDITY_LABEL,
  todayISO,
} from '@/lib/types';
import { createUserApiSchema, passSchema, zodErrorMap } from '@/lib/validation';

interface StudentForm {
  full_name: string;
  email: string;
  password: string;
  enrollment_no: string;
  department: string;
  phone: string;
}

const EMPTY_STUDENT: StudentForm = {
  full_name: '',
  email: '',
  password: '',
  enrollment_no: '',
  department: '',
  phone: '',
};

interface PassForm {
  student_id: string;
  bus_id: string;
  route_id: string;
  pickup_stop_id: string;
  pass_code: string;
  validity_status: ValidityStatus;
  valid_from: string;
  valid_until: string;
  fee_paid: boolean;
}

function addYearsISO(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function validityTone(status: ValidityStatus): 'ok' | 'warn' | 'bad' | 'off' {
  if (status === 'eligible') return 'ok';
  if (status === 'pending') return 'warn';
  return 'bad';
}

function generatePassCode(): string {
  return `PU-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function PeopleContent() {
  const { toast, show, clear } = useToast();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [passes, setPasses] = useState<BusPass[]>([]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [stops, setStops] = useState<BusStop[]>([]);
  const [saving, setSaving] = useState(false);

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Profile | null>(null);
  const [studentForm, setStudentForm] = useState<StudentForm>(EMPTY_STUDENT);
  const [studentErrors, setStudentErrors] = useState<Record<string, string>>({});

  const [passModalOpen, setPassModalOpen] = useState(false);
  const [editingPass, setEditingPass] = useState<BusPass | null>(null);
  const [passForm, setPassForm] = useState<PassForm>({
    student_id: '',
    bus_id: '',
    route_id: '',
    pickup_stop_id: '',
    pass_code: '',
    validity_status: 'pending',
    valid_from: todayISO(),
    valid_until: addYearsISO(1),
    fee_paid: false,
  });
  const [passErrors, setPassErrors] = useState<Record<string, string>>({});
  const [passToDelete, setPassToDelete] = useState<BusPass | null>(null);

  useEffect(() => {
    const unsubs = [
      subscribeProfiles(setProfiles),
      subscribeAllPasses(setPasses),
      subscribeBuses(setBuses),
      subscribeRoutes(setRoutes),
      subscribeStops(setStops),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const students = useMemo(
    () =>
      profiles
        .filter((p) => p.role === 'student')
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [profiles]
  );

  const studentName = (id: string) =>
    profiles.find((p) => p.id === id)?.full_name || 'Unknown student';
  const busLabel = (id: string) => buses.find((b) => b.id === id)?.bus_number || '—';
  const routeLabel = (id: string) => {
    const r = routes.find((x) => x.id === id);
    return r ? `${r.code} · ${r.name}` : '—';
  };
  const stopLabel = (id: string) => stops.find((s) => s.id === id)?.name || '—';
  const passForStudent = (studentId: string) => passes.find((p) => p.student_id === studentId) || null;

  // Student account handlers
  const openAddStudent = () => {
    setEditingStudent(null);
    setStudentForm(EMPTY_STUDENT);
    setStudentErrors({});
    setStudentModalOpen(true);
  };

  const openEditStudent = (student: Profile) => {
    setEditingStudent(student);
    setStudentForm({
      full_name: student.full_name,
      email: student.email,
      password: '',
      enrollment_no: student.enrollment_no || '',
      department: student.department || '',
      phone: student.phone || '',
    });
    setStudentErrors({});
    setStudentModalOpen(true);
  };

  const saveStudent = async () => {
    if (editingStudent) {
      const parsed = createUserApiSchema
        .pick({ full_name: true, enrollment_no: true, department: true, phone: true })
        .safeParse(studentForm);
      if (!parsed.success) {
        setStudentErrors(zodErrorMap(parsed.error));
        return;
      }
      setStudentErrors({});
      setSaving(true);
      try {
        await adminUpdateUser({
          uid: editingStudent.id,
          full_name: parsed.data.full_name,
          enrollment_no: parsed.data.enrollment_no || null,
          department: parsed.data.department || null,
          phone: parsed.data.phone || null,
        });
        show('Student profile updated.');
        setStudentModalOpen(false);
      } catch (err) {
        show(errorText(err), 'bad');
      }
      setSaving(false);
      return;
    }

    const parsed = createUserApiSchema.safeParse({ ...studentForm, role: 'student' });
    if (!parsed.success) {
      setStudentErrors(zodErrorMap(parsed.error));
      return;
    }
    setStudentErrors({});
    setSaving(true);
    try {
      await adminCreateUser({ ...parsed.data, role: 'student' });
      show('Student account created. They can sign in now.');
      setStudentModalOpen(false);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const toggleStudentActive = async (student: Profile) => {
    try {
      await adminUpdateUser({ uid: student.id, is_active: !student.is_active });
      show(`Student ${student.full_name} ${student.is_active ? 'deactivated' : 'activated'}.`);
    } catch (err) {
      show(errorText(err), 'bad');
    }
  };

  // Pass handlers
  const openAddPass = (studentId = '') => {
    setEditingPass(null);
    setPassForm({
      student_id: studentId,
      bus_id: '',
      route_id: '',
      pickup_stop_id: '',
      pass_code: generatePassCode(),
      validity_status: 'pending',
      valid_from: todayISO(),
      valid_until: addYearsISO(1),
      fee_paid: false,
    });
    setPassErrors({});
    setPassModalOpen(true);
  };

  const openEditPass = (pass: BusPass) => {
    setEditingPass(pass);
    setPassForm({
      student_id: pass.student_id,
      bus_id: pass.bus_id,
      route_id: pass.route_id,
      pickup_stop_id: pass.pickup_stop_id,
      pass_code: pass.pass_code,
      validity_status: pass.validity_status,
      valid_from: pass.valid_from,
      valid_until: pass.valid_until,
      fee_paid: pass.fee_paid,
    });
    setPassErrors({});
    setPassModalOpen(true);
  };

  const savePass = async () => {
    const parsed = passSchema.safeParse(passForm);
    if (!parsed.success) {
      setPassErrors(zodErrorMap(parsed.error));
      return;
    }
    setPassErrors({});
    setSaving(true);
    try {
      if (editingPass) {
        await updatePass(editingPass.id, parsed.data);
        show('Bus pass updated.');
      } else {
        await addPass(parsed.data);
        show('Bus pass issued.');
      }
      setPassModalOpen(false);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const removePass = async () => {
    if (!passToDelete) return;
    setSaving(true);
    try {
      await deletePass(passToDelete.id);
      show('Bus pass deleted.');
      setPassToDelete(null);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const passStops = stops
    .filter((s) => s.route_id === passForm.route_id)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  return (
    <>
      <ToastView toast={toast} onClose={clear} />
      <SectionHeader
        eyebrow="People & eligibility"
        title="Students & bus passes"
        description="Manage student accounts and issue or update digital bus passes."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => openAddPass()}>
              <CreditCard className="h-4 w-4" /> Issue pass
            </Button>
            <Button size="sm" onClick={openAddStudent}>
              <UserPlus className="h-4 w-4" /> Add student
            </Button>
          </>
        }
      />

      {/* Students */}
      <Card className="mb-6">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div>
            <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">Directory</p>
            <h2 className="text-sm font-bold text-ink">Students ({students.length})</h2>
          </div>
        </div>
        {students.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No students registered"
              description="Add a student account or ask students to sign up with their university email."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-[0.1em] text-off">
                  <th className="px-5 py-3 font-bold">Student</th>
                  <th className="px-4 py-3 font-bold">Enrollment</th>
                  <th className="px-4 py-3 font-bold">Pass</th>
                  <th className="px-4 py-3 font-bold">Bus / stop</th>
                  <th className="px-4 py-3 font-bold">Account</th>
                  <th className="px-5 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {students.map((student) => {
                  const pass = passForStudent(student.id);
                  return (
                    <tr key={student.id} className="hover:bg-canvas/60">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-ink">{student.full_name}</p>
                        <p className="text-xs text-ink-2">{student.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="num text-xs font-semibold text-ink">
                          {student.enrollment_no || '—'}
                        </p>
                        <p className="text-[11px] text-ink-2">{student.department || '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        {pass ? (
                          <div className="space-y-1">
                            <p className="num text-xs font-bold text-ink">{pass.pass_code}</p>
                            <Badge tone={validityTone(pass.validity_status)}>
                              {VALIDITY_LABEL[pass.validity_status]}
                            </Badge>
                          </div>
                        ) : (
                          <Badge tone="off">Not issued</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-2">
                        {pass ? (
                          <>
                            <span className="num font-semibold text-ink">{busLabel(pass.bus_id)}</span>
                            <br />
                            {stopLabel(pass.pickup_stop_id)}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={student.is_active ? 'ok' : 'bad'}>
                          {student.is_active ? 'Active' : 'Deactivated'}
                        </Badge>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          {pass ? (
                            <Button size="sm" variant="secondary" onClick={() => openEditPass(pass)}>
                              <CreditCard className="h-3.5 w-3.5" /> Pass
                            </Button>
                          ) : (
                            <Button size="sm" variant="secondary" onClick={() => openAddPass(student.id)}>
                              <Plus className="h-3.5 w-3.5" /> Issue pass
                            </Button>
                          )}
                          <Button size="sm" variant="secondary" onClick={() => openEditStudent(student)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant={student.is_active ? 'danger' : 'ok'}
                            onClick={() => toggleStudentActive(student)}
                          >
                            {student.is_active ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Passes */}
      <Card>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div>
            <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">Digital passes</p>
            <h2 className="text-sm font-bold text-ink">Bus passes ({passes.length})</h2>
          </div>
        </div>
        {passes.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<CreditCard className="h-6 w-6" />}
              title="No bus passes issued"
              description="Issue a pass from the student row or the Issue pass button."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-[0.1em] text-off">
                  <th className="px-5 py-3 font-bold">Pass code</th>
                  <th className="px-4 py-3 font-bold">Student</th>
                  <th className="px-4 py-3 font-bold">Route / stop</th>
                  <th className="px-4 py-3 font-bold">Bus</th>
                  <th className="px-4 py-3 font-bold">Validity</th>
                  <th className="px-4 py-3 font-bold">Fee</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-5 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {passes.map((pass) => (
                  <tr key={pass.id} className="hover:bg-canvas/60">
                    <td className="num px-5 py-3 text-xs font-bold text-ink">{pass.pass_code}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-ink">
                      {studentName(pass.student_id)}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2">
                      {routeLabel(pass.route_id)}
                      <br />
                      {stopLabel(pass.pickup_stop_id)}
                    </td>
                    <td className="num px-4 py-3 text-xs font-semibold text-ink">
                      {busLabel(pass.bus_id)}
                    </td>
                    <td className="num px-4 py-3 text-[11px] text-ink-2">
                      {pass.valid_from} → {pass.valid_until}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={pass.fee_paid ? 'ok' : 'warn'}>
                        {pass.fee_paid ? 'Paid' : 'Unpaid'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={validityTone(pass.validity_status)}>
                        {VALIDITY_LABEL[pass.validity_status]}
                      </Badge>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => openEditPass(pass)}>
                          <Edit2 className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setPassToDelete(pass)}>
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

      {/* Student modal */}
      <Modal
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title={editingStudent ? `Edit ${editingStudent.full_name}` : 'Add student account'}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="student_name" error={studentErrors.full_name}>
            <Input
              id="student_name"
              value={studentForm.full_name}
              onChange={(e) => setStudentForm({ ...studentForm, full_name: e.target.value })}
            />
          </Field>
          <Field label="Enrollment number" htmlFor="student_enrollment" error={studentErrors.enrollment_no}>
            <Input
              id="student_enrollment"
              value={studentForm.enrollment_no}
              onChange={(e) => setStudentForm({ ...studentForm, enrollment_no: e.target.value })}
              className="num"
              placeholder="PU24BTECH1005"
            />
          </Field>
          <Field label="Department" htmlFor="student_department" error={studentErrors.department}>
            <Input
              id="student_department"
              value={studentForm.department}
              onChange={(e) => setStudentForm({ ...studentForm, department: e.target.value })}
            />
          </Field>
          <Field label="Phone" htmlFor="student_phone" error={studentErrors.phone}>
            <Input
              id="student_phone"
              value={studentForm.phone}
              onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
            />
          </Field>
          <Field label="Login email" htmlFor="student_email" error={studentErrors.email}>
            <Input
              id="student_email"
              type="email"
              value={studentForm.email}
              onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
              disabled={Boolean(editingStudent)}
              placeholder="student@poornima.edu.in"
            />
          </Field>
          {!editingStudent && (
            <Field label="Temporary password" htmlFor="student_password" error={studentErrors.password}>
              <Input
                id="student_password"
                type="text"
                value={studentForm.password}
                onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })}
                placeholder="Minimum 6 characters"
                className="num"
              />
            </Field>
          )}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setStudentModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={saveStudent} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingStudent ? 'Save student' : 'Create student'}
          </Button>
        </div>
      </Modal>

      {/* Pass modal */}
      <Modal
        open={passModalOpen}
        onClose={() => setPassModalOpen(false)}
        title={editingPass ? `Edit pass ${editingPass.pass_code}` : 'Issue bus pass'}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Student" htmlFor="pass_student" error={passErrors.student_id}>
            <Select
              id="pass_student"
              value={passForm.student_id}
              disabled={Boolean(editingPass)}
              onChange={(e) => setPassForm({ ...passForm, student_id: e.target.value })}
            >
              <option value="">Select student...</option>
              {students.map((s) => {
                const existing = passForStudent(s.id);
                return (
                  <option key={s.id} value={s.id} disabled={Boolean(existing && existing.id !== editingPass?.id)}>
                    {s.full_name} {existing && existing.id !== editingPass?.id ? '(pass exists)' : ''}
                  </option>
                );
              })}
            </Select>
          </Field>
          <Field label="Bus" htmlFor="pass_bus" error={passErrors.bus_id}>
            <Select
              id="pass_bus"
              value={passForm.bus_id}
              onChange={(e) => {
                const bus = buses.find((b) => b.id === e.target.value);
                setPassForm({
                  ...passForm,
                  bus_id: e.target.value,
                  route_id: bus?.route_id || passForm.route_id,
                  pickup_stop_id: '',
                });
              }}
            >
              <option value="">Select bus...</option>
              {buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bus_number} · {b.registration_plate}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Route" htmlFor="pass_route" error={passErrors.route_id}>
            <Select
              id="pass_route"
              value={passForm.route_id}
              onChange={(e) =>
                setPassForm({ ...passForm, route_id: e.target.value, pickup_stop_id: '' })
              }
            >
              <option value="">Select route...</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Pick-up stop" htmlFor="pass_stop" error={passErrors.pickup_stop_id}>
            <Select
              id="pass_stop"
              value={passForm.pickup_stop_id}
              onChange={(e) => setPassForm({ ...passForm, pickup_stop_id: e.target.value })}
            >
              <option value="">Select stop...</option>
              {passStops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.sequence_order}. {s.name} ({s.scheduled_time})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Pass code" htmlFor="pass_code" error={passErrors.pass_code}>
            <div className="flex gap-2">
              <Input
                id="pass_code"
                value={passForm.pass_code}
                onChange={(e) => setPassForm({ ...passForm, pass_code: e.target.value.toUpperCase() })}
                className="num"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPassForm({ ...passForm, pass_code: generatePassCode() })}
                title="Generate pass code"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Field>
          <Field label="Validity status" htmlFor="pass_status" error={passErrors.validity_status}>
            <Select
              id="pass_status"
              value={passForm.validity_status}
              onChange={(e) =>
                setPassForm({ ...passForm, validity_status: e.target.value as ValidityStatus })
              }
            >
              <option value="eligible">Eligible</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
              <option value="expired">Expired</option>
            </Select>
          </Field>
          <Field label="Valid from" htmlFor="pass_from" error={passErrors.valid_from}>
            <Input
              id="pass_from"
              type="date"
              value={passForm.valid_from}
              onChange={(e) => setPassForm({ ...passForm, valid_from: e.target.value })}
            />
          </Field>
          <Field label="Valid until" htmlFor="pass_until" error={passErrors.valid_until}>
            <Input
              id="pass_until"
              type="date"
              value={passForm.valid_until}
              onChange={(e) => setPassForm({ ...passForm, valid_until: e.target.value })}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm font-medium text-ink sm:col-span-2">
            <input
              type="checkbox"
              checked={passForm.fee_paid}
              onChange={(e) => setPassForm({ ...passForm, fee_paid: e.target.checked })}
              className="h-4 w-4 rounded border-line accent-ink"
            />
            Fee paid
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setPassModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={savePass} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingPass ? 'Save pass' : 'Issue pass'}
          </Button>
        </div>
      </Modal>

      {/* Delete pass confirm */}
      <Modal
        open={Boolean(passToDelete)}
        onClose={() => setPassToDelete(null)}
        title="Delete bus pass"
        widthClass="max-w-md"
      >
        <p className="text-sm text-ink-2">
          Delete pass <span className="num font-bold text-ink">{passToDelete?.pass_code}</span>? The
          student will lose digital pass access until a new pass is issued.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setPassToDelete(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={removePass} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete pass
          </Button>
        </div>
      </Modal>
    </>
  );
}

export default function PeoplePage() {
  return (
    <AuthGuard allow="admin">
      <PeopleContent />
    </AuthGuard>
  );
}
