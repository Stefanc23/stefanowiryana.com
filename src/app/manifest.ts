import type { MetadataRoute } from 'next';
import { published } from '@/lib/store';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { profile } = await published();
  return {
    id: '/',
    name: profile.displayName + ' | ' + profile.role,
    short_name: profile.displayName,
    lang: 'en',
    start_url: '/',
    display: 'standalone',
    background_color: '#141618',
    theme_color: '#141618',
    icons: [
      { src: '/android-sw-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/android-sw-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
