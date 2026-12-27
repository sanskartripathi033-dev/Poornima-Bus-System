'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bus as BusIcon, Edit2, Loader2, Plus, Trash2, UserRound, Ban, CheckCircle2 } from 'lucide-react';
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
  addBus,
  deleteBus,
  subscribeBuses,
  subscribeRoutes,
  subscribeProfiles,
  updateBus,
} from '@/lib/firestore';
import { adminCreateUser, adminUpdateUser } from '@/lib/adminApi';
import {
  Bus,
  BusRoute,
  BusStatus,
  Profile,
} from '@/lib/types';
import { busSchema, createUserApiSchema, zodErrorMap } from '@/lib/validation';

interface BusForm {
  bus_number: string;
  registration_plate: string;
  capacity: string;
  status: BusStatus;
  assigned_driver_id: string;
  route_id: string;
}

const EMPTY_BUS: BusForm = {
  bus_number: '',
  registration_plate: '',
  capacity: '45',
  status: 'active',
  assigned_driver_id: '',
  route_id: '',
};

interface DriverForm {
  full_name: string;
  email: string;
  password: string;
  phone: string;
  department: string;
}

const EMPTY_DRIVER: DriverForm = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  department: 'Transport',
};

function statusTone(status: BusStatus): 'ok' | 'warn' | 'off' {
  if (status === 'active') return 'ok';
  if (status === 'maintenance') return 'warn';
  return 'off';
}

function FleetContent() {
  const { toast, show, clear } = useToast();
  const [tab, setTab] = useState<'buses' | 'drivers'>('buses');
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [saving, setSaving] = useState(false);

  const [busModalOpen, setBusModalOpen] = useState(false);
  const [editingBus, setEditingBus] = useState<Bus | null>(null);
  const [busForm, setBusForm] = useState<BusForm>(EMPTY_BUS);
  const [busErrors, setBusErrors] = useState<Record<string, string>>({});
  const [busToDelete, setBusToDelete] = useState<Bus | null>(null);

  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Profile | null>(null);
  const [driverForm, setDriverForm] = useState<DriverForm>(EMPTY_DRIVER);
  const [driverErrors, setDriverErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const unsubs = [
      subscribeBuses(setBuses),
      subscribeRoutes(setRoutes),
      subscribeProfiles(setProfiles),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const drivers = useMemo(
    () =>
      profiles
        .filter((p) => p.role === 'driver')
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [profiles]
  );

  const routeName = (id: string | null) => {
    const route = routes.find((r) => r.id === id);
    return route ? `${route.code} · ${route.name}` : 'Unassigned';
  };
  const driverName = (id: string | null) =>
    profiles.find((p) => p.id === id)?.full_name || 'Unassigned';

  const openAddBus = () => {
    setEditingBus(null);
    setBusForm(EMPTY_BUS);
    setBusErrors({});
    setBusModalOpen(true);
  };

  const openEditBus = (bus: Bus) => {
    setEditingBus(bus);
    setBusForm({
      bus_number: bus.bus_number,
      registration_plate: bus.registration_plate,
      capacity: String(bus.capacity),
      status: bus.status,
      assigned_driver_id: bus.assigned_driver_id || '',
      route_id: bus.route_id || '',
    });
    setBusErrors({});
    setBusModalOpen(true);
  };

  const saveBus = async () => {
    const parsed = busSchema.safeParse({
      ...busForm,
      assigned_driver_id: busForm.assigned_driver_id || null,
      route_id: busForm.route_id || null,
    });
    if (!parsed.success) {
      setBusErrors(zodErrorMap(parsed.error));
      return;
    }
    setBusErrors({});
    setSaving(true);
    try {
      if (editingBus) {
        await updateBus(editingBus.id, parsed.data);
        show('Bus updated.');
      } else {
        await addBus(parsed.data);
        show('Bus added.');
      }
      setBusModalOpen(false);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const toggleBusStatus = async (bus: Bus) => {
    try {
      await updateBus(bus.id, { status: bus.status === 'inactive' ? 'active' : 'inactive' });
      show(`Bus ${bus.bus_number} ${bus.status === 'inactive' ? 'activated' : 'deactivated'}.`);
    } catch (err) {
      show(errorText(err), 'bad');
    }
  };

  const removeBus = async () => {
    if (!busToDelete) return;
    setSaving(true);
    try {
      await deleteBus(busToDelete.id);
      show('Bus deleted.');
      setBusToDelete(null);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const openAddDriver = () => {
    setEditingDriver(null);
    setDriverForm(EMPTY_DRIVER);
    setDriverErrors({});
    setDriverModalOpen(true);
  };

  const openEditDriver = (driver: Profile) => {
    setEditingDriver(driver);
    setDriverForm({
      full_name: driver.full_name,
      email: driver.email,
      password: '',
      phone: driver.phone || '',
      department: driver.department || 'Transport',
    });
    setDriverErrors({});
    setDriverModalOpen(true);
  };

  const saveDriver = async () => {
    if (editingDriver) {
      const parsed = createUserApiSchema
        .pick({ full_name: true, phone: true, department: true })
        .safeParse(driverForm);
      if (!parsed.success) {
        setDriverErrors(zodErrorMap(parsed.error));
        return;
      }
      setDriverErrors({});
      setSaving(true);
      try {
        await adminUpdateUser({
          uid: editingDriver.id,
          full_name: parsed.data.full_name,
          phone: parsed.data.phone || null,
          department: parsed.data.department || null,
        });
        show('Driver profile updated.');
        setDriverModalOpen(false);
      } catch (err) {
        show(errorText(err), 'bad');
      }
      setSaving(false);
      return;
    }

    const parsed = createUserApiSchema.safeParse({ ...driverForm, role: 'driver' });
    if (!parsed.success) {
      setDriverErrors(zodErrorMap(parsed.error));
      return;
    }
    setDriverErrors({});
    setSaving(true);
    try {
      await adminCreateUser({ ...parsed.data, role: 'driver' });
      show('Driver account created. Share the login email and password with the driver.');
      setDriverModalOpen(false);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const toggleDriverActive = async (driver: Profile) => {
    try {
      await adminUpdateUser({ uid: driver.id, is_active: !driver.is_active });
      show(`Driver ${driver.full_name} ${driver.is_active ? 'deactivated' : 'activated'}.`);
    } catch (err) {
      show(errorText(err), 'bad');
    }
  };

  return (
    <>
      <ToastView toast={toast} onClose={clear} />
      <SectionHeader
        eyebrow="Fleet management"
        title="Fleet & drivers"
        description="Register buses, assign drivers and routes, and control account access."
        actions={
          tab === 'buses' ? (
            <Button size="sm" onClick={openAddBus}>
              <Plus className="h-4 w-4" /> Add bus
            </Button>
          ) : (
            <Button size="sm" onClick={openAddDriver}>
              <Plus className="h-4 w-4" /> Add driver
            </Button>
          )
        }
      />

      <div className="mb-5 inline-flex rounded-lg border border-line bg-surface p-1">
        {(['buses', 'drivers'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`rounded-md px-4 py-1.5 text-xs font-bold capitalize transition-colors ${
              tab === item ? 'bg-ink text-white' : 'text-ink-2 hover:text-ink'
            }`}
          >
            {item} ({item === 'buses' ? buses.length : drivers.length})
          </button>
        ))}
      </div>

      {tab === 'buses' ? (
        <Card>
          {buses.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<BusIcon className="h-6 w-6" />}
                title="No buses registered"
                description="Add a bus, then assign it to a route and driver."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[10px] uppercase tracking-[0.1em] text-off">
                    <th className="px-5 py-3 font-bold">Bus</th>
                    <th className="px-4 py-3 font-bold">Registration</th>
                    <th className="px-4 py-3 font-bold">Route</th>
                    <th className="px-4 py-3 font-bold">Driver</th>
                    <th className="px-4 py-3 font-bold">Capacity</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-5 py-3 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {buses
                    .slice()
                    .sort((a, b) => a.bus_number.localeCompare(b.bus_number))
                    .map((bus) => (
                      <tr key={bus.id} className="hover:bg-canvas/60">
                        <td className="num px-5 py-3 font-bold text-ink">{bus.bus_number}</td>
                        <td className="num px-4 py-3 text-xs text-ink-2">{bus.registration_plate}</td>
                        <td className="px-4 py-3 text-xs text-ink-2">{routeName(bus.route_id)}</td>
                        <td className="px-4 py-3 text-xs text-ink-2">{driverName(bus.assigned_driver_id)}</td>
                        <td className="num px-4 py-3 text-xs text-ink-2">{bus.capacity}</td>
                        <td className="px-4 py-3">
                          <Badge tone={statusTone(bus.status)}>{bus.status}</Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end gap-1.5">
                            <Button size="sm" variant="secondary" onClick={() => openEditBus(bus)}>
                              <Edit2 className="h-3.5 w-3.5" /> Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => toggleBusStatus(bus)}
                              title={bus.status === 'inactive' ? 'Activate bus' : 'Deactivate bus'}
                            >
                              {bus.status === 'inactive' ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : (
                                <Ban className="h-3.5 w-3.5" />
                              )}
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => setBusToDelete(bus)}>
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
      ) : (
        <Card>
          {drivers.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<UserRound className="h-6 w-6" />}
                title="No drivers yet"
                description="Create a driver account. The driver signs in with this email and password."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[10px] uppercase tracking-[0.1em] text-off">
                    <th className="px-5 py-3 font-bold">Driver</th>
                    <th className="px-4 py-3 font-bold">Contact</th>
                    <th className="px-4 py-3 font-bold">Assigned bus</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-5 py-3 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {drivers.map((driver) => {
                    const assigned = buses.filter((b) => b.assigned_driver_id === driver.id);
                    return (
                      <tr key={driver.id} className="hover:bg-canvas/60">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-ink">{driver.full_name}</p>
                          <p className="text-xs text-ink-2">{driver.email}</p>
                        </td>
                        <td className="num px-4 py-3 text-xs text-ink-2">{driver.phone || '—'}</td>
                        <td className="num px-4 py-3 text-xs text-ink-2">
                          {assigned.length ? assigned.map((b) => b.bus_number).join(', ') : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={driver.is_active ? 'ok' : 'bad'}>
                            {driver.is_active ? 'Active' : 'Deactivated'}
                          </Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end gap-1.5">
                            <Button size="sm" variant="secondary" onClick={() => openEditDriver(driver)}>
                              <Edit2 className="h-3.5 w-3.5" /> Edit
                            </Button>
                            <Button
                              size="sm"
                              variant={driver.is_active ? 'danger' : 'ok'}
                              onClick={() => toggleDriverActive(driver)}
                            >
                              {driver.is_active ? 'Deactivate' : 'Activate'}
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
      )}

      {/* Bus modal */}
      <Modal
        open={busModalOpen}
        onClose={() => setBusModalOpen(false)}
        title={editingBus ? `Edit bus ${editingBus.bus_number}` : 'Add bus'}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bus number" htmlFor="bus_number" error={busErrors.bus_number}>
            <Input
              id="bus_number"
              value={busForm.bus_number}
              onChange={(e) => setBusForm({ ...busForm, bus_number: e.target.value })}
              placeholder="PU-03"
              className="num"
            />
          </Field>
          <Field label="Registration plate" htmlFor="registration_plate" error={busErrors.registration_plate}>
            <Input
              id="registration_plate"
              value={busForm.registration_plate}
              onChange={(e) => setBusForm({ ...busForm, registration_plate: e.target.value })}
              placeholder="RJ14 PB 1203"
              className="num"
            />
          </Field>
          <Field label="Capacity" htmlFor="capacity" error={busErrors.capacity}>
            <Input
              id="capacity"
              type="number"
              min={1}
              value={busForm.capacity}
              onChange={(e) => setBusForm({ ...busForm, capacity: e.target.value })}
              className="num"
            />
          </Field>
          <Field label="Status" htmlFor="bus_status" error={busErrors.status}>
            <Select
              id="bus_status"
              value={busForm.status}
              onChange={(e) => setBusForm({ ...busForm, status: e.target.value as BusStatus })}
            >
              <option value="active">Active</option>
              <option value="maintenance">Maintenance</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
          <Field label="Assigned driver" htmlFor="assigned_driver_id" error={busErrors.assigned_driver_id}>
            <Select
              id="assigned_driver_id"
              value={busForm.assigned_driver_id}
              onChange={(e) => setBusForm({ ...busForm, assigned_driver_id: e.target.value })}
            >
              <option value="">Unassigned</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Route" htmlFor="route_id" error={busErrors.route_id}>
            <Select
              id="route_id"
              value={busForm.route_id}
              onChange={(e) => setBusForm({ ...busForm, route_id: e.target.value })}
            >
              <option value="">Unassigned</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setBusModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={saveBus} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingBus ? 'Save changes' : 'Add bus'}
          </Button>
        </div>
      </Modal>

      {/* Delete bus confirm */}
      <Modal
        open={Boolean(busToDelete)}
        onClose={() => setBusToDelete(null)}
        title="Delete bus"
        widthClass="max-w-md"
      >
        <p className="text-sm text-ink-2">
          Delete <span className="num font-bold text-ink">{busToDelete?.bus_number}</span>? Buses with
          active passes should be set to inactive instead. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setBusToDelete(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={removeBus} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete bus
          </Button>
        </div>
      </Modal>

      {/* Driver modal */}
      <Modal
        open={driverModalOpen}
        onClose={() => setDriverModalOpen(false)}
        title={editingDriver ? `Edit ${editingDriver.full_name}` : 'Add driver account'}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="driver_name" error={driverErrors.full_name}>
            <Input
              id="driver_name"
              value={driverForm.full_name}
              onChange={(e) => setDriverForm({ ...driverForm, full_name: e.target.value })}
              placeholder="Driver name"
            />
          </Field>
          <Field label="Phone" htmlFor="driver_phone" error={driverErrors.phone}>
            <Input
              id="driver_phone"
              value={driverForm.phone}
              onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
              placeholder="+91 98xxx xxxxx"
            />
          </Field>
          <Field label="Department / shift" htmlFor="driver_dept" error={driverErrors.department}>
            <Input
              id="driver_dept"
              value={driverForm.department}
              onChange={(e) => setDriverForm({ ...driverForm, department: e.target.value })}
              placeholder="Transport · North Fleet"
            />
          </Field>
          <Field label="Login email" htmlFor="driver_email" error={driverErrors.email}>
            <Input
              id="driver_email"
              type="email"
              value={driverForm.email}
              onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })}
              placeholder="driver@poornima.edu.in"
              disabled={Boolean(editingDriver)}
            />
          </Field>
          {!editingDriver && (
            <Field
              label="Temporary password"
              htmlFor="driver_password"
              hint="Minimum 6 characters. Share it privately."
              error={driverErrors.password}
            >
              <Input
                id="driver_password"
                type="text"
                value={driverForm.password}
                onChange={(e) => setDriverForm({ ...driverForm, password: e.target.value })}
                placeholder="Minimum 6 characters"
                className="num"
              />
            </Field>
          )}
        </div>
        <p className="mt-3 text-xs text-ink-2">
          {editingDriver
            ? 'Email and password are managed by Firebase Auth. Use the deactivate button to block sign-in.'
            : 'The account is created verified, so the driver can sign in immediately.'}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDriverModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={saveDriver} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingDriver ? 'Save changes' : 'Create driver'}
          </Button>
        </div>
      </Modal>
    </>
  );
}

export default function FleetPage() {
  return (
    <AuthGuard allow="admin">
      <FleetContent />
    </AuthGuard>
  );
}
