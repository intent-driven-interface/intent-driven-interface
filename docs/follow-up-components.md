# Follow-up components

Once you’ve [registered your components](../README.md#3-register-react-components), you can open one from another and control which other paths can open it.

## Open a component from another component

Use `useOpenComponent` to open another registered component without asking the model. For example, add a **View receipts** button to the expenses view that opens receipts for the selected month. Register `expenseReceipts` alongside `expenses` with the same `{ month }` input schema.

*Use the form `useOpenComponent<typeof componentSchemas>()` so TypeScript checks the target ID and its input.*

```tsx
component: function Expenses({ componentInput, useOpenComponent }) {
  const openComponent = useOpenComponent<typeof componentSchemas>();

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
```

With `reopenThisComponentOnClose: true`, explicitly closing the receipts view reopens expenses with its original input and any edits captured when receipts opened. The reopened instance does not restore the caller’s output. This works whether or not receipts produces output and does not start a model turn. If the user sends a new message or opens a different component instead, that automatic close does not reopen the caller. Omit the option to use the [normal close behavior](../README.md#component-lifecycle).

## Control how components open

Set these flags in the [component schema](../README.md#1-create-component-schemas):

- `disableStandaloneOpen: true` blocks standalone opening via `useIDI().openComponent()`, including from chat history or pins. Keep the component’s summary visible in history, but omit reopen and pin actions.
- `disableAgentOpen: true` keeps the component out of the model’s tool list.

The flags work independently. Neither prevents a component from being opened via `useOpenComponent()` from inside another component.

### When to use each flag

Leave standalone opening enabled by default. For example, the receipts view above can reopen from history or a pin using its saved `month`; it does not need the expenses view to be open.

- **Keep a summary without a reopen action.** Set `disableStandaloneOpen: true` for a view users shouldn’t reopen from history or pins, such as a submitted form. Render its summary without **Reopen** or **Pin** actions. The model can still open a new instance.
- **Let users open a component, but not the model.** Set `disableAgentOpen: true` when a component should open only in response to a user action, not at the agent’s initiative (e.g. modifying a protected entry from a list). Users can still reopen it from history or pins.
- **Open only from another component.** Set both flags when only another component should be able to open it, such as a confirmation dialog launched from a form. The model can’t open it directly. After it closes, its summary still appears in chat history, but users can’t reopen it from history or pins.
