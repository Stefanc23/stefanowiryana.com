import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { NextConfig } from 'next';

const pdfFonts = [
  './node_modules/@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-{Regular,Bold}.woff',
  './node_modules/@ibm/plex-serif/fonts/complete/woff/IBMPlexSerif-Bold.woff',
];
const socialArtwork = [
  pdfFonts[0],
  './public/logo.png',
  './public/art/readingNook.webp',
  './public/art/stefano.webp',
  './public/art/models/*.webp',
];

const nextConfig: NextConfig = {
  // The 16.5 CLI checker intermittently fails to parse --showConfig here.
  // Keep full type checking through the TypeScript 5 compiler API.
  experimental: { useTypeScriptCli: false },
  env: {
    BUNDLED_PORTRAIT_PATH:
      '/media/' +
      createHash('sha256')
        .update(readFileSync('public/art/stefano.webp'))
        .digest('hex'),
  },
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1'],
  poweredByHeader: false,
  serverExternalPackages: ['pdfkit', '@libsql/client'],
  outputFileTracingIncludes: {
    '/resume': pdfFonts,
    '/api/studio/pdf': pdfFonts,
    '/api/studio/pdf/worker': [
      './node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
    ],
    '/opengraph-image': socialArtwork,
    '/social/*': socialArtwork,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      ...['/studio/:path*', '/api/studio/:path*'].map((source) => ({
        source,
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
    ];
  },
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: '(?:stfn\\.vercel\\.app|stefanowiryana\\.com)',
          },
        ],
        destination: 'https://www.stefanowiryana.com/:path*',
        permanent: true,
      },
      { source: '/dev', destination: '/projects', permanent: true },
      {
        source: '/site.webmanifest',
        destination: '/manifest.webmanifest',
        permanent: true,
      },
      {
        source: '/twitter-image',
        destination: '/opengraph-image',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
