import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DevelopmentAgentation } from './development-agentation';
import { homepageUrl } from './site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(homepageUrl),
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        {children}
        <DevelopmentAgentation />
      </body>
    </html>
  );
}
