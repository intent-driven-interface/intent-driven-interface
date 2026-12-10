import type { Metadata } from 'next';
import { DemoComponentExplorer } from './demo-component-explorer';

export const metadata: Metadata = {
  title: 'Future Bank component explorer',
  description:
    'Preview Future Bank components in the demo chat with named or custom inputs, without a model.',
  alternates: { canonical: 'https://www.intent-driven-interface.dev/demo/idi' },
};

export default function Page() {
  return <DemoComponentExplorer />;
}
