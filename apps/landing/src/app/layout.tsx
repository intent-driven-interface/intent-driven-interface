import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DevelopmentAgentation } from './development-agentation';
import './globals.css';

const title =
  'Intent-Driven Interface — The right controls, at the right time.';
const description =
  'Intent-Driven Interface (IDI) is an open-source framework for apps that respond to requests with UI components.';
const heroImage = {
  url: '/human-control-dial.webp',
  width: 1400,
  height: 1050,
  alt: 'A human hand turns a black control dial against a rising sunflower-yellow sun.',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.intent-driven-interface.dev'),
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    title,
    description,
    images: [heroImage],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: [heroImage],
  },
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
