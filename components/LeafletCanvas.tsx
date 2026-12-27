'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getMapProvider } from '@/lib/mapProvider';
import type { MapMarker, RouteMapProps } from './RouteMap';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createIcon(marker: MapMarker): L.DivIcon {
  if (marker.kind === 'bus') {
    const bg = marker.live ? '#0D9488' : '#64748B';
    return L.divIcon({
      className: '',
      html: `<div class="pu-map-marker" style="min-width:52px;height:26px;padding:0 8px;background:${bg};color:#fff;white-space:nowrap;">${escapeHtml(marker.label)}</div>`,
      iconSize: [54, 26],
      iconAnchor: [27, 13],
      popupAnchor: [0, -14],
    });
  }
  if (marker.kind === 'campus') {
    return L.divIcon({
      className: '',
      html: `<div class="pu-map-marker" style="width:34px;height:34px;background:#0F172A;color:#fff;font-size:11px;">PU</div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -18],
    });
  }
  if (marker.kind === 'pickup') {
    return L.divIcon({
      className: '',
      html: `<div class="pu-map-marker" style="width:22px;height:22px;background:#fff;border:4px solid #0D9488;"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      popupAnchor: [0, -12],
    });
  }
  return L.divIcon({
    className: '',
    html: `<div class="pu-map-marker" style="width:12px;height:12px;background:#0F172A;border-width:2px;"></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
    popupAnchor: [0, -8],
  });
}

export default function LeafletCanvas({
  center,
  zoom = 13,
  markers,
  polyline,
  fitMarkers = false,
  onMapClick,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const clickRef = useRef(onMapClick);
  const fitKeyRef = useRef('');

  useEffect(() => {
    clickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });
    const provider = getMapProvider();
    L.tileLayer(provider.tileUrl, {
      attribution: provider.attribution,
      maxZoom: provider.maxZoom,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    map.on('click', (event: L.LeafletMouseEvent) => {
      clickRef.current?.(
        Number(event.latlng.lat.toFixed(6)),
        Number(event.latlng.lng.toFixed(6))
      );
    });
    mapRef.current = map;

    const resizeTimer = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(resizeTimer);
      map.stop();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      polylineRef.current = null;
    };
    // Map instance is created once; updates are handled in the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Markers + fit bounds
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markers.forEach((marker) => {
      if (!Number.isFinite(marker.lat) || !Number.isFinite(marker.lng)) return;
      const m = L.marker([marker.lat, marker.lng], { icon: createIcon(marker) }).addTo(layer);
      const content = document.createElement('div');
      const title = document.createElement('div');
      title.style.fontWeight = '700';
      title.style.fontSize = '13px';
      title.textContent = marker.label;
      content.appendChild(title);
      if (marker.sublabel) {
        const sub = document.createElement('div');
        sub.style.color = '#475569';
        sub.style.fontSize = '11px';
        sub.style.marginTop = '2px';
        sub.textContent = marker.sublabel;
        content.appendChild(sub);
      }
      m.bindPopup(content);
    });

    const fitKey = `${markers.map((m) => `${m.id}:${m.lat.toFixed(4)}:${m.lng.toFixed(4)}`).join('|')}`;
    const idsKey = markers.map((m) => m.id).join('|');
    const previousIds = fitKeyRef.current.split('#')[0];
    fitKeyRef.current = `${idsKey}#${fitKey}`;
    if (fitMarkers && markers.length > 0 && idsKey !== previousIds) {
      const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }
  }, [markers, fitMarkers]);

  // Route polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (polylineRef.current) {
      polylineRef.current.remove();
      polylineRef.current = null;
    }
    if (polyline && polyline.length > 1) {
      polylineRef.current = L.polyline(polyline, {
        color: '#0F172A',
        weight: 3,
        opacity: 0.65,
        dashArray: '1 7',
        lineCap: 'round',
      }).addTo(map);
    }
  }, [polyline]);

  return <div ref={containerRef} className="h-full w-full" style={{ zIndex: 0 }} />;
}
