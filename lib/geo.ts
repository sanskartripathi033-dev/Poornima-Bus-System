import { BusStop } from './types';

const EARTH_RADIUS_KM = 6371;
const ROAD_FACTOR = 1.35; // Haversine straight-line to approximate road distance.
const DEFAULT_SPEED_KMH = 24;

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface EtaEstimate {
  straightKm: number;
  roadKm: number;
  etaMinutes: number;
  etaTime: Date;
}

export function estimateEta(params: {
  busLat: number;
  busLng: number;
  stopLat: number;
  stopLng: number;
  speedKmh?: number;
  now?: Date;
}): EtaEstimate {
  const { busLat, busLng, stopLat, stopLng, now = new Date() } = params;
  const speed = params.speedKmh && params.speedKmh > 3 ? params.speedKmh : DEFAULT_SPEED_KMH;
  const straightKm = haversineKm(busLat, busLng, stopLat, stopLng);
  const roadKm = straightKm * ROAD_FACTOR;
  const minutes = Math.max(1, Math.round((roadKm / speed) * 60));
  return {
    straightKm,
    roadKm,
    etaMinutes: minutes,
    etaTime: new Date(now.getTime() + minutes * 60_000),
  };
}

export function routeDistanceKm(stops: BusStop[]): number {
  const ordered = stops.slice().sort((a, b) => a.sequence_order - b.sequence_order);
  let total = 0;
  for (let i = 1; i < ordered.length; i += 1) {
    total += haversineKm(
      ordered[i - 1].latitude,
      ordered[i - 1].longitude,
      ordered[i].latitude,
      ordered[i].longitude
    );
  }
  return total * ROAD_FACTOR;
}

export function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

export function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatTimeHHmm(hhmm: string): string {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return hhmm;
  return hhmm; // Already 24h HH:mm, rendered in mono font.
}

export function relativeTime(date: Date | null, now: Date = new Date()): string {
  if (!date) return 'No heartbeat';
  const diffSec = Math.max(0, Math.round((now.getTime() - date.getTime()) / 1000));
  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec} s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} h ago`;
  return `${Math.floor(hr / 24)} d ago`;
}

export const STALE_GPS_MS = 45_000;

export function isStale(updatedAt: Date | null, now: Date = new Date()): boolean {
  if (!updatedAt) return true;
  return now.getTime() - updatedAt.getTime() > STALE_GPS_MS;
}
