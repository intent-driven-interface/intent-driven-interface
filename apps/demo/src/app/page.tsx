import { ChatWorkspace } from '../chat-workspace';

import { isDemoAIAvailable } from '../server/idi/ai-availability';

// Gateway credentials can come from the current deployment request.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <ChatWorkspace aiAvailable={isDemoAIAvailable()} />;
}
