import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Leaflet uses browser-only APIs.
  transpilePackages: ['leaflet'],
  // Keep firebase-admin out of the server bundle.
  serverExternalPackages: ['firebase-admin'],
  turbopack: {},
};

export default nextConfig;
