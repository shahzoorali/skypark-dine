import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Skypark Cafe',
    short_name: 'Skypark',
    description: 'The dine-in menu at Skypark Cafe, Banjara Hills, Hyderabad.',
    start_url: '/',
    display: 'standalone',
    background_color: '#2D2D2D',
    theme_color: '#2D2D2D',
    icons: [
      { src: '/icons/app-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/app-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/app-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
