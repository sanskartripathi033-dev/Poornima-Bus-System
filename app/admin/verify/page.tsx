'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  ShieldCheck,
  UserSearch,
  XCircle,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import DigitalPassCard from '@/components/DigitalPassCard';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  SectionHeader,
  Textarea,
} from '@/components/ui';
import { ToastView, errorText, useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import {
  addVerificationLog,
  changePassStatusWithAudit,
  subscribeAllPasses,
  subscribeAllVerificationLogs,
  subscribeBuses,
  subscribeProfiles,
  subscribeRoutes,
  subscribeStops,
} from '@/lib/firestore';
import {
  Bus,
  BusPass,
  BusRoute,
  BusStop,
  Profile,
  ValidityStatus,
  VALIDITY_LABEL,
  VerificationLog,
} from '@/lib/types';
import { relativeTime, formatClock } from '@/lib/geo';
import { verificationDecisionSchema } from '@/lib/validation';

type Decision = {
  pass: BusPass;
  mode: 'status' | 'check';
  status?: ValidityStatus;
};

const DECISION_TITLE: Record<string, string> = {
  eligible: 'Restore pass eligibility',
  suspended: 'Suspend bus pass',
  expired: 'Mark pass as expired',
  pending: 'Set pass to pending',
};

function VerifyContent() {
  const { profile } = useAuth();
  const { toast, show, clear } = useToast();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [passes, setPasses] = useState<BusPass[]>([]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [stops, setStops] = useState<BusStop[]>([]);
  const [logs, setLogs] = useState<VerificationLog[]>([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubs = [
      subscribeProfiles(setProfiles),
      subscribeAllPasses(setPasses),
      subscribeBuses(setBuses),
      subscribeRoutes(setRoutes),
      subscribeStops(setStops),
      subscribeAllVerificationLogs(setLogs),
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

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((student) => {
      const pass = passes.find((p) => p.student_id === student.id);
      return (
        student.full_name.toLowerCase().includes(q) ||
        (student.enrollment_no || '').toLowerCase().includes(q) ||
        (pass?.pass_code || '').toLowerCase().includes(q)
      );
    });
  }, [students, passes, search]);

  const selectedStudent = students.find((s) => s.id === selectedId) || null;
  const selectedPass = selectedStudent
    ? passes.find((p) => p.student_id === selectedStudent.id) || null
    : null;
  const selectedBus = selectedPass ? buses.find((b) => b.id === selectedPass.bus_id) || null : null;
  const selectedRoute = selectedPass
    ? routes.find((r) => r.id === selectedPass.route_id) || null
    : null;
  const selectedStop = selectedPass
    ? stops.find((s) => s.id === selectedPass.pickup_stop_id) || null
    : null;

  const nameById = (id: string) =>
    profiles.find((p) => p.id === id)?.full_name || (id === 'system' ? 'System' : 'Staff');

  const passLogs = useMemo(() => {
    const list = selectedPass
      ? logs.filter((l) => l.pass_id === selectedPass.id)
      : logs.slice().sort((a, b) => (b.checked_at?.getTime() || 0) - (a.checked_at?.getTime() || 0)).slice(0, 8);
    return list
      .slice()
      .sort((a, b) => (b.checked_at?.getTime() || 0) - (a.checked_at?.getTime() || 0));
  }, [logs, selectedPass]);

  const openDecision = (pass: BusPass, mode: Decision['mode'], status?: ValidityStatus) => {
    if (!status) {
      setDecision({ pass, mode });
    } else {
      setDecision({ pass, mode, status });
    }
    setReason('');
    setReasonError('');
  };

  const submitDecision = async () => {
    if (!decision || !profile) return;
    const parsed = verificationDecisionSchema.safeParse({ status: decision.status, reason });
    if (decision.mode === 'check') {
      if (reason.trim().length < 3) {
        setReasonError('Add a reason (at least 3 characters).');
        return;
      }
    } else if (!parsed.success) {
      setReasonError(parsed.error.issues[0]?.message || 'Add a reason.');
      return;
    }
    setReasonError('');
    setSaving(true);
    try {
      if (decision.mode === 'status' && decision.status) {
        await changePassStatusWithAudit({
          passId: decision.pass.id,
          checkedBy: profile.id,
          newStatus: decision.status,
          reason: reason.trim(),
        });
        show(`Pass ${decision.pass.pass_code} set to ${decision.status}. Audit log saved.`);
      } else {
        const result = decision.pass.validity_status === 'eligible' ? 'eligible' : 'ineligible';
        await addVerificationLog({
          pass_id: decision.pass.id,
          checked_by: profile.id,
          result,
          reason: reason.trim(),
        });
        show(`Check recorded: ${result.toUpperCase()}.`);
      }
      setDecision(null);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  return (
    <>
      <ToastView toast={toast} onClose={clear} />
      <SectionHeader
        eyebrow="Gate operations"
        title="Eligibility & digital ID verification"
        description="Search a student by name, enrollment number or pass code. Inspect the pass and record decisions with a reason."
      />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* Student search */}
        <Card className="self-start">
          <div className="border-b border-line px-4 py-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-off" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, enrollment no. or pass code"
                className="pl-9"
                aria-label="Search students"
              />
            </div>
            <p className="num mt-2 text-[10px] font-bold uppercase tracking-[0.12em] text-off">
              {filteredStudents.length} of {students.length} students
            </p>
          </div>
          {filteredStudents.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<UserSearch className="h-5 w-5" />}
                title="No matching students"
                description="Try a name, enrollment number or pass serial."
              />
            </div>
          ) : (
            <ul className="max-h-[560px] divide-y divide-line overflow-y-auto">
              {filteredStudents.map((student) => {
                const pass = passes.find((p) => p.student_id === student.id) || null;
                const active = student.id === selectedId;
                return (
                  <li key={student.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(student.id)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        active ? 'bg-ink text-white' : 'hover:bg-canvas'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{student.full_name}</span>
                        <span
                          className={`num block text-[11px] ${
                            active ? 'text-white/70' : 'text-ink-2'
                          }`}
                        >
                          {student.enrollment_no || 'No enrollment'} · {pass?.pass_code || 'No pass'}
                        </span>
                      </span>
                      {pass ? (
                        <span
                          className={`num rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                            active
                              ? 'border-white/30 text-white'
                              : pass.validity_status === 'eligible'
                                ? 'border-ok/25 bg-ok/10 text-ok-strong'
                                : 'border-bad/25 bg-bad/10 text-bad'
                          }`}
                        >
                          {VALIDITY_LABEL[pass.validity_status]}
                        </span>
                      ) : (
                        <span
                          className={`num rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                            active ? 'border-white/30 text-white' : 'border-line text-off'
                          }`}
                        >
                          No pass
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Detail */}
        <div>
          {!selectedStudent ? (
            <EmptyState
              icon={<ShieldCheck className="h-7 w-7" />}
              title="Select a student to verify"
              description="Search by name, enrollment ID or pass code. The digital bus pass and audit actions appear here."
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col gap-6 xl:flex-row">
                <DigitalPassCard
                  profile={selectedStudent}
                  pass={selectedPass}
                  bus={selectedBus}
                  route={selectedRoute}
                  stop={selectedStop}
                />

                <div className="flex-1 space-y-4">
                  <Card className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                          Account
                        </p>
                        <h2 className="text-sm font-bold text-ink">{selectedStudent.full_name}</h2>
                      </div>
                      <Badge tone={selectedStudent.is_active ? 'ok' : 'bad'}>
                        {selectedStudent.is_active ? 'Active account' : 'Deactivated'}
                      </Badge>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Email</dt>
                        <dd className="mt-0.5 break-all text-ink">{selectedStudent.email}</dd>
                      </div>
                      <div>
                        <dt className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Phone</dt>
                        <dd className="num mt-0.5 text-ink">{selectedStudent.phone || '—'}</dd>
                      </div>
                      <div>
                        <dt className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Department</dt>
                        <dd className="mt-0.5 text-ink">{selectedStudent.department || '—'}</dd>
                      </div>
                      <div>
                        <dt className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Pass updated</dt>
                        <dd className="num mt-0.5 text-ink">
                          {selectedPass?.updated_at ? relativeTime(selectedPass.updated_at) : '—'}
                        </dd>
                      </div>
                    </dl>
                  </Card>

                  {selectedPass ? (
                    <Card className="p-5">
                      <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                        Eligibility actions
                      </p>
                      <h2 className="mt-0.5 text-sm font-bold text-ink">
                        Current status: {VALIDITY_LABEL[selectedPass.validity_status]}
                      </h2>
                      <p className="mt-1 text-xs text-ink-2">
                        Every status change needs a reason and is written to the audit log.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="ok"
                          disabled={selectedPass.validity_status === 'eligible'}
                          onClick={() => openDecision(selectedPass, 'status', 'eligible')}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Mark eligible
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={selectedPass.validity_status === 'suspended'}
                          onClick={() => openDecision(selectedPass, 'status', 'suspended')}
                        >
                          <XCircle className="h-3.5 w-3.5" /> Suspend
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={selectedPass.validity_status === 'expired'}
                          onClick={() => openDecision(selectedPass, 'status', 'expired')}
                        >
                          <AlertOctagon className="h-3.5 w-3.5" /> Mark expired
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openDecision(selectedPass, 'check')}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" /> Record gate check
                        </Button>
                      </div>
                    </Card>
                  ) : (
                    <Card className="p-5">
                      <p className="text-sm font-bold text-ink">No bus pass issued</p>
                      <p className="mt-1 text-xs text-ink-2">
                        Issue a pass in People &amp; Passes before recording eligibility decisions.
                      </p>
                      <Link href="/admin/people" className="mt-4 inline-block">
                        <Button size="sm" variant="secondary">
                          Open People &amp; Passes
                        </Button>
                      </Link>
                    </Card>
                  )}
                </div>
              </div>

              {/* Audit log */}
              <Card>
                <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                  <div>
                    <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                      Verification logs
                    </p>
                    <h2 className="text-sm font-bold text-ink">
                      {selectedPass ? `Audit trail for ${selectedPass.pass_code}` : 'Recent checks'}
                    </h2>
                  </div>
                  <Clock className="h-4 w-4 text-off" />
                </div>
                {passLogs.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      title="No verification logs yet"
                      description="Status changes and manual checks will be listed here."
                    />
                  </div>
                ) : (
                  <ul className="divide-y divide-line">
                    {passLogs.map((log) => (
                      <li key={log.id} className="flex items-start justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <p className="text-sm text-ink">{log.reason}</p>
                          <p className="num mt-1 text-[10px] text-off">
                            {nameById(log.checked_by)}
                            {log.checked_at
                              ? ` · ${log.checked_at.toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })} ${formatClock(log.checked_at)}`
                              : ''}
                          </p>
                        </div>
                        <Badge tone={log.result === 'eligible' ? 'ok' : 'bad'}>{log.result}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Reason modal */}
      <Modal
        open={Boolean(decision)}
        onClose={() => setDecision(null)}
        title={
          decision?.mode === 'check'
            ? `Record gate check · ${decision.pass.pass_code}`
            : decision?.status
              ? `${DECISION_TITLE[decision.status]} · ${decision.pass.pass_code}`
              : 'Verification decision'
        }
        widthClass="max-w-md"
      >
        <p className="text-sm text-ink-2">
          {decision?.mode === 'check'
            ? 'Log an inspection result for this pass. The current eligibility status is used.'
            : 'The student and transport office can see this status change. A reason is mandatory.'}
        </p>
        <div className="mt-4">
          <Field label="Reason" htmlFor="decision_reason" error={reasonError}>
            <Textarea
              id="decision_reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                decision?.mode === 'check'
                  ? 'e.g. Pass checked at main gate'
                  : 'e.g. Fee receipt verified at transport office'
              }
              autoFocus
            />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDecision(null)}>
            Cancel
          </Button>
          <Button
            variant={
              decision?.status === 'suspended' || decision?.status === 'expired' ? 'danger' : 'primary'
            }
            onClick={submitDecision}
            disabled={saving}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {decision?.mode === 'check' ? 'Log check' : 'Confirm change'}
          </Button>
        </div>
      </Modal>
    </>
  );
}

export default function VerifyPage() {
  return (
    <AuthGuard allow="admin">
      <VerifyContent />
    </AuthGuard>
  );
}
