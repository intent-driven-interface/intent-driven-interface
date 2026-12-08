'use client';

import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';

import type { AppProps } from './app';
import { BankProvider } from './domain/bank-provider';
import { ChatHeader } from './ui/header';

// Pins are initialized from this browser's local storage.
const App = dynamic(() => import('./app').then((module) => module.App), {
  ssr: false,
  loading: () => (
    <main className="flex h-full flex-col bg-background">
      <ChatHeader />
      <p
        role="status"
        className="mx-auto w-full max-w-3xl px-4 py-6 text-sm text-muted-foreground sm:px-6"
      >
        Loading chat…
      </p>
    </main>
  ),
});

type ChatWorkspaceProps = AppProps &
  Pick<ComponentProps<typeof BankProvider>, 'initialBank'>;

export function ChatWorkspace({
  initialBank,
  ...appProps
}: ChatWorkspaceProps) {
  return (
    <BankProvider initialBank={initialBank}>
      <App {...appProps} />
    </BankProvider>
  );
}
