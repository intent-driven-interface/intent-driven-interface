import { defineComponent } from '@intent-driven-interface/frontend';
import { useState } from 'react';
import { X, LogOut } from 'lucide-react';
import { Button } from '../../ui/button';

import {
  confirmedSignOutStatus as confirmed,
  signOutTitle,
  type signOutSchema,
  type SignOutStatus,
} from './sign-out.schema';

export const signOut = defineComponent<typeof signOutSchema>({
  component: function SignOut({ closeComponent }) {
    const [pending, setPending] = useState<SignOutStatus | null>(null);
    const [failed, setFailed] = useState(false);

    async function finish(status: SignOutStatus) {
      if (pending !== null) return;
      setPending(status);
      setFailed(false);
      try {
        await closeComponent({
          setComponentOutput: { status },
          agentFollowUp: false,
        });
      } catch {
        setFailed(true);
      } finally {
        setPending(null);
      }
    }

    return (
      <div>
        <p className="text-sm text-muted-foreground">
          Record a sign-out request in this chat?
        </p>
        <p role="alert" className="text-sm text-destructive">
          {failed ? 'Could not complete this action. Please try again.' : ''}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending === confirmed}
            aria-disabled={pending === 'cancelled'}
            onClick={() => void finish('cancelled')}
          >
            <X className="size-3.5" aria-hidden="true" />
            {pending === 'cancelled' ? 'Cancelling…' : 'Cancel'}
          </Button>
          <Button
            type="button"
            disabled={pending === 'cancelled'}
            aria-disabled={pending === confirmed}
            onClick={() => void finish(confirmed)}
          >
            <LogOut className="size-3.5" aria-hidden="true" />
            {pending === confirmed ? 'Confirming…' : 'Confirm request'}
          </Button>
        </div>
      </div>
    );
  },
  componentSummary: function SignOutSummary() {
    return <span>{signOutTitle}</span>;
  },
  outputSummary: function SignOutResult({ status }) {
    return (
      <span>
        {status === confirmed
          ? 'Sign-out request recorded'
          : 'Sign-out cancelled'}
      </span>
    );
  },
});
