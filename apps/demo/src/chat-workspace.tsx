'use client';

import dynamic from 'next/dynamic';
import { DemoAIAvailability } from './domain/demo-ai-context';
import { DemoShipmentsProvider } from './domain/demo-shipments';

// Pins are initialized from this browser's local storage.
const App = dynamic(() => import('./app').then((module) => module.App), {
  ssr: false,
  loading: () => (
    <main className="grid min-h-dvh place-items-center bg-background p-6 text-center">
      <div className="max-w-md space-y-3">
        <h1 className="text-2xl font-bold">Flowdock</h1>
        <p>Track sample shipments and draft customer updates in chat.</p>
        <p role="status">Loading chat…</p>
      </div>
    </main>
  ),
});

export function ChatWorkspace({ aiAvailable }: { aiAvailable: boolean }) {
  return (
    <DemoAIAvailability value={aiAvailable}>
      <DemoShipmentsProvider>
        <App />
      </DemoShipmentsProvider>
    </DemoAIAvailability>
  );
}
