'use client';

import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import { Button } from '@/ui/button';

const suggestedRequests = [
  'How much did I spend on groceries this month?',
  'Move $50 from checking to savings.',
];
const composerPrompt = 'What would you like to do?';

export function ChatInput({
  onSendMessage,
  disabled,
  generationFailed,
  updateFailed,
}: {
  onSendMessage: (text: string) => Promise<void>;
  disabled?: boolean;
  generationFailed: boolean;
  updateFailed: boolean;
}) {
  const [input, setInput] = useState('');
  const [sendFailed, setSendFailed] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isBusy = disabled || isSending;

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        120
      )}px`;
    }
  }, [input]);

  async function sendRequest(text: string, source: 'composer' | 'suggestion') {
    const request = text.trim();
    if (!request || isBusy) return;

    setIsSending(true);
    setSendFailed(false);
    if (source === 'composer') setInput('');

    try {
      await onSendMessage(request);
    } catch {
      if (source === 'composer') setInput((current) => current || text);
      setSendFailed(true);
    } finally {
      setIsSending(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      if (!event.repeat) event.currentTarget.form?.requestSubmit();
    }
  }

  const errorMessage = sendFailed
    ? 'Couldn’t send your request. Please try again.'
    : generationFailed
      ? 'Couldn’t generate a reply. Try your request again.'
      : updateFailed
        ? 'Couldn’t save the latest change in chat. Please try again.'
        : '';

  return (
    <div className="max-h-1/2 shrink-0 overflow-y-auto border-t border-border bg-background px-4 py-3 sm:px-6 sm:py-4">
      <div className="mx-auto max-w-3xl">
        <p role="alert" className="mb-2 text-sm text-destructive empty:m-0">
          {errorMessage}
        </p>

        <div
          role="group"
          aria-label="Suggested requests"
          className="mb-2 flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap"
        >
          {suggestedRequests.map((suggestion) => (
            <Button
              key={suggestion}
              type="button"
              variant="outline"
              size="sm"
              aria-disabled={isBusy}
              onClick={() => void sendRequest(suggestion, 'suggestion')}
              className="h-auto min-h-9 max-w-full justify-start border-input whitespace-normal px-3 py-1.5 text-left text-xs leading-snug"
            >
              {suggestion}
            </Button>
          ))}
        </div>

        <form
          aria-label="Chat prompt"
          className="flex items-end gap-2 rounded-xl border border-input bg-card p-1.5 has-[textarea:focus]:border-ring has-[textarea:focus]:ring-1 has-[textarea:focus]:ring-ring"
          onSubmit={(event) => {
            event.preventDefault();
            void sendRequest(input, 'composer');
          }}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            aria-label={composerPrompt}
            placeholder={composerPrompt}
            className="min-h-9 min-w-0 flex-1 resize-none bg-transparent py-2 pl-2 text-base leading-5 text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm"
            rows={1}
            enterKeyHint="send"
            maxLength={2_000}
            readOnly={isBusy}
          />

          <Button
            type="submit"
            onClick={(event) => {
              if (event.detail === 0) textareaRef.current?.focus();
            }}
            disabled={!input.trim() || isBusy}
          >
            Send
          </Button>
        </form>
      </div>
    </div>
  );
}
