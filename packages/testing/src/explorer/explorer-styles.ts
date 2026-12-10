const root = 'idi-component-explorer';

export const explorerClasses = {
  root,

  catalog: `${root}__catalog`,
  search: `${root}__search`,
  groups: `${root}__groups`,
  groupTitle: `${root}__group-title`,
  groupCaret: `${root}__group-caret`,
  workspace: `${root}__workspace`,
  inputPanel: `${root}__input-panel`,
  inputBody: `${root}__input-body`,
  fields: `${root}__fields`,
  field: `${root}__field`,
  control: `${root}__control`,
  selectWrap: `${root}__select-wrap`,
  selectCaret: `${root}__select-caret`,
  fieldError: `${root}__field-error`,
  panelActions: `${root}__panel-actions`,
  panelButton: `${root}__panel-button`,
  jsonToggle: `${root}__json-toggle`,
  muted: `${root}__muted`,
  editor: `${root}__editor`,
  errors: `${root}__errors`,
  chat: `${root}__chat`,
  visuallyHidden: `${root}__visually-hidden`,
};

const c = explorerClasses;

export const explorerStyles = `
/* Grayscale only, following the host page's color-scheme. See color-guide.md. */
.${c.root} {
  /* Neutral: structure and static content. */
  --idi-explorer-field: light-dark(#fff, #0a0a0a);
  --idi-explorer-surface: light-dark(#fafafa, #171717);
  --idi-explorer-emphasis: light-dark(#ededed, #262626);
  --idi-explorer-border: light-dark(#d4d4d4, #404040);
  --idi-explorer-text: light-dark(#404040, #d4d4d4);
  --idi-explorer-muted: light-dark(#595959, #a3a3a3);
  --idi-explorer-placeholder: light-dark(#737373, #8c8c8c);
  --idi-explorer-error: light-dark(#000, #fff);
  /* Primary fade: actionable elements only. */
  --idi-explorer-primary: light-dark(#000, #fff);
  --idi-explorer-primary-control: color-mix(in srgb, var(--idi-explorer-primary) 55%, var(--idi-explorer-field));
  --idi-explorer-primary-selected: color-mix(in srgb, var(--idi-explorer-primary) 14%, transparent);
  --idi-explorer-primary-hover: color-mix(in srgb, var(--idi-explorer-primary) 8%, transparent);
  box-sizing: border-box;
  --idi-explorer-gutter: clamp(1rem, 2vw, 1.75rem);
  display: grid;
  grid-template-columns: 16rem minmax(0, 1fr);
  height: 100dvh;
  color: CanvasText;
  background: Canvas;
  font: 1rem/1.5 system-ui, sans-serif;
}


.${c.catalog}, .${c.inputPanel} {
  display: grid;
  align-content: start;
  min-width: 0;
  gap: .75rem;
  padding: var(--idi-explorer-gutter);
  color: var(--idi-explorer-text);
  background: var(--idi-explorer-surface);
}
.${c.catalog} {
  padding: .75rem;
  gap: .375rem;
  overflow: auto;
  border-inline-end: 1px solid var(--idi-explorer-border);
}
.${c.catalog} > label { color: var(--idi-explorer-muted); font-size: .875rem; }
.${c.groups}, .${c.groups} ul {
  display: grid;
  gap: .25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.${c.groups} { margin-block-start: .375rem; }
.${c.groups} ul { padding-inline-start: 1rem; }
.${c.groupTitle} {
  display: grid;
  grid-template-columns: 1rem minmax(0, 1fr);
  gap: .25rem;
  list-style: none;
  padding: .25rem 0;
  overflow-wrap: anywhere;
  font-size: .9375rem;
  color: var(--idi-explorer-primary);
  font-weight: 600;
  cursor: pointer;
}
.${c.groupTitle}::-webkit-details-marker { display: none; }
.${c.groupCaret} {
  width: 1rem;
  height: 1lh;
  color: var(--idi-explorer-primary);
  transform: rotate(-90deg);
}
.${c.groupCaret}:dir(rtl) { transform: rotate(90deg); }
.${c.groups} details[open] > .${c.groupTitle} > .${c.groupCaret} { transform: rotate(0deg); }
@media (prefers-reduced-motion: no-preference) {
  .${c.groupCaret} { transition: transform 160ms ease; }
}
.${c.workspace} {
  display: grid;
  /* The input panel scrolls past a quarter of the height, leaving the rest to the chat. */
  grid-template-rows: fit-content(25%) minmax(0, 1fr);
  min-width: 0;
  overflow: auto;
}
.${c.inputPanel} {
  grid-template-columns: minmax(0, 1fr) auto;
  min-height: 0;
  overflow: auto;
  align-items: start;
  border-block-end: 1px solid var(--idi-explorer-border);
}
.${c.inputBody} { display: grid; gap: .5rem; min-width: 0; }
.${c.fields} { display: flex; flex-wrap: wrap; align-items: start; gap: .75rem 1rem; }
.${c.field} { display: grid; gap: .25rem; min-width: 10rem; max-width: 100%; }
.${c.field} > label, .${c.inputBody} > label { color: var(--idi-explorer-muted); font-size: .875rem; }
.${c.fieldError} { margin: 0; color: var(--idi-explorer-error); font-size: .8125rem; overflow-wrap: anywhere; }
.${c.muted}, .${c.catalog} > p {
  margin: 0;
  color: var(--idi-explorer-muted);
  overflow-wrap: anywhere;
}
.${c.search}, .${c.editor}, .${c.control} {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding: .5rem .625rem;
  border: 1px solid var(--idi-explorer-primary-control);
  border-radius: .375rem;
  color: var(--idi-explorer-primary);
  background: var(--idi-explorer-field);
  font: inherit;
}
.${c.search} { border-color: var(--idi-explorer-primary); }
.${c.control} { padding: .375rem .5rem; }
.${c.control}[data-empty], .${c.control}::placeholder { color: var(--idi-explorer-placeholder); }
.${c.control} option { color: var(--idi-explorer-primary); }
.${c.selectWrap} { position: relative; display: grid; }
.${c.selectWrap} > select { appearance: none; padding-inline-end: 2rem; }
.${c.selectCaret} {
  position: absolute;
  inset-block: 0;
  inset-inline-end: .5rem;
  width: 1rem;
  height: 100%;
  color: var(--idi-explorer-primary);
  pointer-events: none;
}
.${c.control}[readonly] { color: var(--idi-explorer-muted); background: var(--idi-explorer-emphasis); }
.${c.control}[aria-invalid], .${c.editor}[aria-invalid] { border-style: dashed; border-color: var(--idi-explorer-error); }
.${c.editor} {
  min-height: 5rem;
  resize: vertical;
  font: .875rem/1.5 ui-monospace, monospace;
}
.${c.panelActions} { display: grid; gap: .375rem; }
.${c.groups} button, .${c.panelButton} {
  padding: .375rem .625rem;
  border: 1px solid var(--idi-explorer-primary-control);
  border-radius: .375rem;
  color: var(--idi-explorer-primary);
  background: var(--idi-explorer-field);
  font: inherit;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.${c.groups} button {
  width: 100%;
  border-color: transparent;
  background: transparent;
  text-align: start;
}
.${c.groups} button:hover { background: var(--idi-explorer-primary-hover); }
.${c.groups} button[aria-current] { background: var(--idi-explorer-primary-selected); }
.${c.groups} button[aria-current] { font-weight: 600; }
.${c.panelButton} { font-size: .875rem; }
.${c.panelButton}:disabled { color: var(--idi-explorer-placeholder); border-color: var(--idi-explorer-border); cursor: default; }
.${c.jsonToggle} { font-family: ui-monospace, monospace; }
.${c.jsonToggle}[aria-pressed='true'] {
  border-color: var(--idi-explorer-primary);
  color: var(--idi-explorer-field);
  background: var(--idi-explorer-primary);
}
.${c.search}:focus-visible, .${c.editor}:focus-visible, .${c.control}:focus-visible,
.${c.groupTitle}:focus-visible, .${c.groups} button:focus-visible, .${c.panelButton}:focus-visible {
  outline: 2px solid var(--idi-explorer-primary);
  outline-offset: 2px;
}
.${c.errors} {
  margin: 0;
  padding: .5rem .75rem .5rem 1.75rem;
  border: 1px dashed var(--idi-explorer-error);
  border-radius: .375rem;
  color: var(--idi-explorer-error);
  overflow-wrap: anywhere;
}
.${c.chat} {
  min-width: 0;
  min-height: 0;
  overflow: auto;

}
.${c.visuallyHidden} {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@media (max-width: 48rem) {
  .${c.root} { height: auto; min-height: 100dvh; grid-template-columns: minmax(0, 1fr); align-content: start; }
  .${c.catalog} { max-height: 38dvh; border-inline-end: 0; border-block-end: 1px solid var(--idi-explorer-border); }
  .${c.workspace} { grid-template-rows: auto; grid-auto-rows: max(24rem, 70dvh); }
}
`;
