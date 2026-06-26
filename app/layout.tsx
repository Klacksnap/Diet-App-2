import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'CutCoach', description: 'Calorie, macro, barcode, weight projection and coaching app', manifest: '/manifest.json', appleWebApp: { capable: true, title: 'CutCoach', statusBarStyle: 'default' }};
export const viewport: Viewport = { themeColor: '#16a34a', width: 'device-width', initialScale: 1 };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
