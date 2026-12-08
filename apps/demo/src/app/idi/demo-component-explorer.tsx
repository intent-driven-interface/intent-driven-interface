'use client';

import { IDIComponentExplorer } from '@intent-driven-interface/testing/explorer';
import { useState } from 'react';
import { ChatWorkspace } from '../../chat-workspace';
import { componentSchemas } from '../../components/idi/component-schemas';
import { createBankSeed } from '../../domain/bank-seed';
import { createDemoScenarios } from './scenarios';

const explorerBackend = {
  url: `${process.env.NEXT_PUBLIC_DEMO_BASE_PATH}/idi/api`,
};

export function DemoComponentExplorer() {
  const [{ initialBank, scenarios }] = useState(() => {
    const initialBank = createBankSeed();
    return {
      initialBank,
      scenarios: createDemoScenarios(initialBank.purchases[0].id),
    };
  });

  return (
    <IDIComponentExplorer
      componentSchemas={componentSchemas}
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
