import type { Metadata } from 'next';
import { DevelopmentAgentation } from './development-agentation';
import '../index.css';

export const metadata: Metadata = {
  title: 'Future Bank',
  description: 'Explore your spending or try a transfer.',
  alternates: { canonical: 'https://www.intent-driven-interface.dev/demo' },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <DevelopmentAgentation />
      </body>
    </html>
  );
}
