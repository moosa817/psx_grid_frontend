import './globals.css';
import type { Metadata } from 'next';
import Navbar from '@/components/Navbar';
import Background from '@/components/Background';

export const metadata: Metadata = {
  title: 'PSX Grid | Advanced Financial Data',
  description: 'AI-powered financial data and filing analysis for PSX.',
  icons: {
    icon: '/psxgrid_icon.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark">
      <body>
        <Background />
        <Navbar />
        <div style={{ paddingTop: '80px' }}>
          {children}
        </div>
      </body>
    </html>
  );
}