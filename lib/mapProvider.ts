// Map tile provider abstraction. Default is OpenStreetMap (no API key).
// Set NEXT_PUBLIC_MAP_PROVIDER=mapbox and NEXT_PUBLIC_MAPBOX_TOKEN to use Mapbox.

export interface MapProviderConfig {
  name: 'osm' | 'mapbox';
  tileUrl: string;
  attribution: string;
  maxZoom: number;
}

export function getMapProvider(): MapProviderConfig {
  const provider = (process.env.NEXT_PUBLIC_MAP_PROVIDER || 'osm').toLowerCase();
  const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

  if (provider === 'mapbox' && mapboxToken) {
    return {
      name: 'mapbox',
      tileUrl: `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`,
      attribution:
        '&copy; <a href="https://www.mapbox.com/about/maps/">Mapbox</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 20,
    };
  }

  return {
    name: 'osm',
    tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  };
}
