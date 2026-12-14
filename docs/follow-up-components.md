# Follow-up components

Once you’ve [registered your component graphics](../README.md#3-register-component-graphics), you can open one from another and control which other paths can open it.

## Open a component from another component

Use the `useOpenComponent` prop of the `open` graphic to open another registered component without asking the model. For example, add a **View receipts** button to the expenses component that opens receipts for the selected month. Register `expenseReceipts` alongside `expenses` with the same `{ month }` input schema.

_Use the form `useOpenComponent<typeof componentDefinitions>()` so TypeScript checks the target ID and its input._

```tsx
open: function Expenses({ componentInput, useOpenComponent }) {
  const openComponent = useOpenComponent<typeof componentDefinitions>();

  return (
    <>
      <h2>Expenses for {componentInput.month}</h2>
      <button
        type="button"
        onClick={() =>
          openComponent(
            'expenseReceipts',
            { month: componentInput.month },
            { reopenThisComponentOnClose: true }
          )
        }
      >
        View receipts
      </button>
    </>
  );
},
// closed: …
```

With `reopenThisComponentOnClose: true`, explicitly closing receipts reopens expenses with its original input and any edits captured when receipts opened. The reopened instance does not restore the caller’s output. This works whether or not receipts produces output and does not start a model turn. If the user sends a new message or opens a different component instead, that automatic close does not reopen the caller. Omit the option to use the [normal close behavior](../README.md#component-lifecycle).

## Control how components open

Set `openBy` in the [component definition](../README.md#1-define-components). Both flags default to `true`:

- `openBy.user: false` blocks user opens via `useIDI().openComponent()`, including from chat history or pins. Keep the component’s closed graphic visible in history, but omit reopen and pin actions.
- `openBy.model: false` keeps the component out of the model’s tool list.

The flags work independently. Neither prevents a component from being opened via `useOpenComponent()` from another component’s open graphic.

### When to use each flag

Leave user opening enabled by default. For example, the receipts component above can reopen from history or a pin using its saved `month`; it does not need expenses to be open.

- **Keep the closed graphic without a reopen action.** Set `openBy: { user: false }` for a component users shouldn’t reopen from history or pins, such as a submitted form. Render its closed graphic without **Reopen** or **Pin** actions. The model can still open a new instance.
- **Let users open a component, but not the model.** Set `openBy: { model: false }` when a component should open only in response to a user action, not at the agent’s initiative (e.g. modifying a protected entry from a list). Users can still reopen it from history or pins.
- **Open only from another component.** Set `openBy: { model: false, user: false }` when only another component should be able to open it, such as a confirmation dialog launched from a form. The model can’t open it directly. After it closes, its closed graphic still appears in chat history, but users can’t reopen it from history or pins.
