import { useId, type ReactNode } from 'react';
import { Caret } from './explorer-caret.js';
import type { InputField } from './explorer-fields.js';
import { formatInput, formatPath, type InputIssue } from './explorer-input.js';
import { explorerClasses as c } from './explorer-styles.js';

const unsetOption = 'unset';
const nullOption = 'null';
const otherOption = 'other';
const nullLabel = 'None';
const unsetLabel = 'Not set';

/** Only text that round-trips exactly, so typing "1.0" or "007" isn't rewritten mid-edit. */
function parseCanonicalNumber(text: string): number | null {
  const number = Number(text);
  return Number.isFinite(number) && String(number) === text ? number : null;
}

type InputPanelProps = {
  /** Null when the input schema has no top-level object properties. */
  fields: InputField[] | null;
  input: unknown;
  draft: string;
  issues: InputIssue[];
  showJson: boolean;
  onShowJsonChange: (showJson: boolean) => void;
  onInputChange: (input: Record<string, unknown>) => void;
  onDraftChange: (draft: string) => void;
  /** Restart the chat with the last valid input. */
  onReset: () => void;
  canReset: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A count changes far less often than the messages, so typing doesn't re-announce each one. */
function describeIssueCount(count: number): string {
  if (count === 0) return '';
  return count === 1 ? 'Input has 1 error.' : `Input has ${count} errors.`;
}

function IssueList({ id, issues }: { id?: string; issues: InputIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <ul id={id} className={c.errors}>
      {issues.map((issue, index) => (
        <li key={index}>
          {issue.path}: {issue.message}
        </li>
      ))}
    </ul>
  );
}

function FieldControl({
  field,
  value,
  id,
  describedBy,
  onChange,
}: {
  field: InputField;
  value: unknown;
  id: string;
  describedBy: string | undefined;
  onChange: (value: unknown) => void;
}): ReactNode {
  const common = {
    id,
    className: c.control,
    'aria-invalid': describedBy ? true : undefined,
    'aria-describedby': describedBy,
  };
  const { control } = field;
  const emptyValue = field.nullable ? null : undefined;
  // Empty text and number inputs stand for the same value as these labels.
  const emptyLabel = field.nullable
    ? nullLabel
    : field.required
      ? undefined
      : unsetLabel;

  switch (control.kind) {
    case 'enum': {
      const index = control.options.findIndex((option) =>
        Object.is(option, value)
      );
      const selected =
        value === undefined
          ? unsetOption
          : value === null
            ? nullOption
            : index >= 0
              ? String(index)
              : otherOption;
      return (
        <span className={c.selectWrap}>
          <select
            {...common}
            data-empty={
              selected === unsetOption || selected === nullOption || undefined
            }
            value={selected}
            onChange={(event) => {
              const choice = event.currentTarget.value;
              if (choice === unsetOption) onChange(undefined);
              else if (choice === nullOption) onChange(null);
              else onChange(control.options[Number(choice)]);
            }}
          >
            {(!field.required || value === undefined) && (
              <option value={unsetOption}>{unsetLabel}</option>
            )}
            {(field.nullable || value === null) && (
              <option value={nullOption}>{nullLabel}</option>
            )}
            {control.options.map((option, optionIndex) => (
              <option key={optionIndex} value={String(optionIndex)}>
                {String(option)}
              </option>
            ))}
            {selected === otherOption && (
              <option value={otherOption} disabled>
                {formatInput(value)}
              </option>
            )}
          </select>
          <Caret className={c.selectCaret} />
        </span>
      );
    }
    case 'number':
      return (
        <input
          {...common}
          type="number"
          placeholder={emptyLabel}
          step={control.integer ? 1 : 'any'}
          value={typeof value === 'number' ? value : ''}
          onChange={(event) => {
            const { value: text, valueAsNumber } = event.currentTarget;
            onChange(text === '' ? emptyValue : valueAsNumber);
          }}
        />
      );
    case 'string':
      return (
        <input
          {...common}
          type="text"
          placeholder={emptyLabel}
          spellCheck={false}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => {
            const text = event.currentTarget.value;
            onChange(text === '' && field.nullable ? null : text);
          }}
        />
      );
    case 'stringOrNumber':
      return (
        <input
          {...common}
          type="text"
          placeholder={emptyLabel}
          spellCheck={false}
          value={
            typeof value === 'string' || typeof value === 'number'
              ? String(value)
              : ''
          }
          onChange={(event) => {
            const text = event.currentTarget.value;
            if (text === '' && field.nullable) onChange(null);
            else onChange(parseCanonicalNumber(text) ?? text);
          }}
        />
      );
    case 'json':
      return (
        <input
          {...common}
          type="text"
          readOnly
          title="Edit this value in JSON"
          value={JSON.stringify(value) ?? ''}
        />
      );
  }
}

/** Edit the selected component's input with schema-derived controls or raw JSON. */
export function InputPanel({
  fields,
  input,
  draft,
  issues,
  showJson,
  onShowJsonChange,
  onInputChange,
  onDraftChange,
  onReset,
  canReset,
}: InputPanelProps) {
  const baseId = useId();
  const values = isRecord(input) ? input : {};
  const isJsonView = showJson || fields === null;
  const fieldKeys = new Set(fields?.map(({ key }) => key));
  const generalIssues = isJsonView
    ? issues
    : issues.filter(({ field }) => field === null || !fieldKeys.has(field));

  function setField(key: string, value: unknown) {
    const next = Object.fromEntries(
      Object.entries(values).filter(([entryKey]) => entryKey !== key)
    );
    onInputChange(value === undefined ? next : { ...next, [key]: value });
  }

  return (
    <div className={c.inputPanel}>
      <div className={c.inputBody}>
        {isJsonView ? (
          <>
            <label htmlFor={`${baseId}json`}>Input (JSON)</label>
            <textarea
              className={c.editor}
              id={`${baseId}json`}
              value={draft}
              // Fit every line; the panel scrolls once it reaches its height cap.
              rows={draft.split('\n').length}
              spellCheck={false}
              autoCapitalize="off"
              aria-invalid={issues.length > 0 || undefined}
              aria-describedby={
                issues.length > 0 ? `${baseId}issues` : undefined
              }
              onChange={(event) => onDraftChange(event.currentTarget.value)}
            />
          </>
        ) : fields.length === 0 ? (
          <p className={c.muted}>This component has no input.</p>
        ) : (
          <div className={c.fields}>
            {fields.map((field) => {
              const id = `${baseId}field-${field.key}`;
              const errorId = `${id}-issues`;
              const fieldIssues = issues.filter(
                (issue) => issue.field === field.key
              );
              return (
                <div className={c.field} key={field.key}>
                  <label htmlFor={id}>{field.key}</label>
                  <FieldControl
                    field={field}
                    value={values[field.key]}
                    id={id}
                    describedBy={fieldIssues.length > 0 ? errorId : undefined}
                    onChange={(value) => setField(field.key, value)}
                  />
                  {fieldIssues.length > 0 && (
                    <p id={errorId} className={c.fieldError}>
                      {fieldIssues
                        .map(({ path, message }) =>
                          path === formatPath([field.key])
                            ? message
                            : `${path}: ${message}`
                        )
                        .join(' ')}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <IssueList id={`${baseId}issues`} issues={generalIssues} />
        {/* Rendered while empty so screen readers track later changes. */}
        <p role="status" className={c.visuallyHidden}>
          {describeIssueCount(issues.length)}
        </p>
      </div>
      <div className={c.panelActions}>
        {fields !== null && fields.length > 0 && (
          <button
            type="button"
            className={`${c.panelButton} ${c.jsonToggle}`}
            aria-pressed={showJson}
            onClick={() => onShowJsonChange(!showJson)}
          >
            JSON
          </button>
        )}
        <button
          type="button"
          className={c.panelButton}
          disabled={!canReset}
          onClick={onReset}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
