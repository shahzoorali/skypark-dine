import type { Viewport } from 'next';
import './admin.css';

export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#1d1c1a' }],
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1,
};

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
