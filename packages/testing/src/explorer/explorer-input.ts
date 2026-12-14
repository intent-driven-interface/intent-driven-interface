import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import { schema as z } from '@intent-driven-interface/backend/component-definitions';
import { buildScenarioMessages } from '../scenarios.js';
import type { ExplorerComponent } from './explorer-selection.js';

/** A validation message, attached to a top-level input key when it has one. */
export type InputIssue = {
  field: string | null;
  path: string;
  message: string;
};

type ValidationResult =
  | { ok: true; initialMessages: IDIChatMessage[] }
  | { ok: false; issues: InputIssue[] };

/** Format an issue path as a JSONPath-style string such as `$.items[0]["a-b"]`. */
export function formatPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((formatted, key) => {
    if (typeof key === 'number') return `${formatted}[${key}]`;
    const name = String(key);
    return /^[A-Za-z_$][\w$]*$/.test(name)
      ? `${formatted}.${name}`
      : `${formatted}[${JSON.stringify(name)}]`;
  }, '$');
}

function issueAt(path: readonly PropertyKey[], message: string): InputIssue {
  const [field] = path;
  return {
    field: typeof field === 'string' ? field : null,
    path: formatPath(path),
    message,
  };
}

/** Pretty-print input for the editor; an empty string when it isn't serializable. */
export function formatInput(input: unknown): string {
  try {
    return JSON.stringify(input, null, 2) ?? '';
  } catch {
    return '';
  }
}

/** Parse the JSON editor text, reporting a syntax error as a root-level issue. */
export function parseDraft(
  draft: string
): { ok: true; input: unknown } | { ok: false; issues: InputIssue[] } {
  try {
    return { ok: true, input: JSON.parse(draft) };
  } catch (error) {
    const message = error instanceof Error ? ` ${error.message}` : '';
    return { ok: false, issues: [issueAt([], `Invalid JSON.${message}`)] };
  }
}

/** Check input against the component schema and build seed messages when it passes. */
export function validateInput(
  component: ExplorerComponent,
  input: unknown
): ValidationResult {
  try {
    const initialMessages = buildScenarioMessages(
      component.id,
      component.definition,
      input
    );
    return { ok: true, initialMessages };
  } catch (error) {
    const issues =
      error instanceof z.ZodError
        ? error.issues.flatMap((issue) =>
            issue.code === 'unrecognized_keys'
              ? issue.keys.map((key) =>
                  issueAt([...issue.path, key], 'Unrecognized key')
                )
              : issueAt(issue.path, issue.message)
          )
        : [
            issueAt(
              [],
              error instanceof Error
                ? error.message
                : 'Could not validate this input.'
            ),
          ];
    return { ok: false, issues };
  }
}
