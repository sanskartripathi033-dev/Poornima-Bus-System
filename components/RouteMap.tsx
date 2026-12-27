'use client';

import dynamic from 'next/dynamic';

const LeafletCanvas = dynamic(() => import('./LeafletCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-canvas">
      <span className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">Loading map</span>
    </div>
  ),
});

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: 'bus' | 'stop' | 'pickup' | 'campus';
  label: string;
  sublabel?: string;
  live?: boolean;
}

export interface RouteMapProps {
  center: [number, number];
  zoom?: number;
  markers: MapMarker[];
  polyline?: [number, number][];
  fitMarkers?: boolean;
  onMapClick?: (lat: number, lng: number) => void;
  className?: string;
}

export default function RouteMap({ className = 'h-[420px]', ...props }: RouteMapProps) {
  return (
    <div className={`w-full overflow-hidden rounded-xl border border-line bg-canvas ${className}`}>
      <LeafletCanvas {...props} />
    </div>
  );
}
