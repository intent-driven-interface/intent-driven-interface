'use client';

import { IDIComponentExplorer } from '@intent-driven-interface/testing/explorer';
import { useState } from 'react';
import { ChatWorkspace } from '../../chat-workspace';
import { componentDefinitions } from '../../components/idi/component-definitions';
import { createBankSeed } from '../../domain/bank-seed';
import { createDemoScenarios } from './scenarios';

const explorerBackend = {
  url: `${process.env.NEXT_PUBLIC_DEMO_BASE_PATH}/idi/api`,
};

/** The Future Bank chat in the component explorer, backed by the model-free endpoint. */
export function DemoComponentExplorer() {
  // Seed once so scenario purchase IDs match the bank every remounted chat starts from.
  const [{ initialBank, scenarios }] = useState(() => {
    const initialBank = createBankSeed();
    return {
      initialBank,
      scenarios: createDemoScenarios(initialBank.purchases[0].id),
    };
  });

  return (
    <IDIComponentExplorer
      componentDefinitions={componentDefinitions}
      scenarios={scenarios}
      backend={explorerBackend}
      renderChat={({ initialMessages, backend }) => (
        <ChatWorkspace
          backend={backend}
          initialMessages={initialMessages}
          initialBank={initialBank}
          persistPins={false}
        />
      )}
    />
  );
}
