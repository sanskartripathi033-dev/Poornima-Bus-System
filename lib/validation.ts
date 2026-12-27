import { z } from 'zod';

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24-hour)');

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must have at least 6 characters.'),
});

export const signupSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name.').max(80),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must have at least 6 characters.'),
  enrollment_no: z.string().trim().min(2, 'Enter your enrollment number.').max(40),
  department: z.string().trim().max(80).optional().or(z.literal('')),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export const busSchema = z.object({
  bus_number: z.string().trim().min(1, 'Bus number is required.').max(20),
  registration_plate: z.string().trim().min(1, 'Registration plate is required.').max(24),
  capacity: z.coerce.number().int().min(1, 'Capacity must be 1 or more.').max(200),
  status: z.enum(['active', 'maintenance', 'inactive']),
  assigned_driver_id: z.string().trim().nullable(),
  route_id: z.string().trim().nullable(),
});

export const routeSchema = z.object({
  name: z.string().trim().min(2, 'Route name is required.').max(80),
  code: z.string().trim().min(1, 'Route code is required.').max(20),
  shift: z.enum(['morning_pickup', 'evening_drop', 'both']),
  active_date: dateString.nullable(),
  notes: z.string().trim().max(300).nullable(),
});

export const stopSchema = z.object({
  route_id: z.string().min(1, 'Route is required.'),
  name: z.string().trim().min(2, 'Stop name is required.').max(80),
  sequence_order: z.coerce.number().int().min(1, 'Order must be 1 or more.'),
  latitude: z.coerce.number().min(-90, 'Latitude must be -90 to 90.').max(90, 'Latitude must be -90 to 90.'),
  longitude: z.coerce.number().min(-180, 'Longitude must be -180 to 180.').max(180, 'Longitude must be -180 to 180.'),
  scheduled_time: timeString,
});

export const passSchema = z.object({
  student_id: z.string().min(1, 'Student is required.'),
  bus_id: z.string().min(1, 'Bus is required.'),
  route_id: z.string().min(1, 'Route is required.'),
  pickup_stop_id: z.string().min(1, 'Pickup stop is required.'),
  pass_code: z.string().trim().min(3, 'Pass code is required.').max(40),
  validity_status: z.enum(['eligible', 'expired', 'suspended', 'pending']),
  valid_from: dateString,
  valid_until: dateString,
  fee_paid: z.boolean(),
});

export const dispatchSchema = z.object({
  target_date: dateString,
  direction: z.enum(['to_campus', 'from_campus']),
  route_id: z.string().min(1, 'Route is required.'),
  bus_id: z.string().min(1, 'Bus is required.'),
  note: z.string().trim().max(200).nullable(),
});

export const announcementSchema = z.object({
  target_date: dateString,
  route_id: z.string().nullable(),
  bus_id: z.string().nullable(),
  title: z.string().trim().min(2, 'Title is required.').max(100),
  message: z.string().trim().min(2, 'Message is required.').max(600),
});

export const verificationDecisionSchema = z.object({
  status: z.enum(['eligible', 'expired', 'suspended', 'pending']),
  reason: z.string().trim().min(3, 'Add a reason (at least 3 characters).').max(200),
});

export const verifyCheckSchema = z.object({
  reason: z.string().trim().min(3, 'Add a reason (at least 3 characters).').max(200),
});

export const createUserApiSchema = z.object({
  role: z.enum(['driver', 'student']),
  full_name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(6),
  enrollment_no: z.string().trim().max(40).optional().or(z.literal('')),
  department: z.string().trim().max(80).optional().or(z.literal('')),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
});

export const updateUserApiSchema = z.object({
  uid: z.string().min(1),
  is_active: z.boolean().optional(),
  full_name: z.string().trim().min(2).max(80).optional(),
  enrollment_no: z.string().trim().max(40).nullable().optional(),
  department: z.string().trim().max(80).nullable().optional(),
  phone: z.string().trim().max(20).nullable().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type BusInput = z.infer<typeof busSchema>;
export type RouteInput = z.infer<typeof routeSchema>;
export type StopInput = z.infer<typeof stopSchema>;
export type PassInput = z.infer<typeof passSchema>;
export type DispatchInput = z.infer<typeof dispatchSchema>;
export type AnnouncementInput = z.infer<typeof announcementSchema>;

export function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message || 'Please check the form.';
}

export function zodErrorMap(error: z.ZodError): Record<string, string> {
  const map: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!map[key]) map[key] = issue.message;
  }
  return map;
}
