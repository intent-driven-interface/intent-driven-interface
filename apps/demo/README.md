# Future Bank

Future Bank shows how [Intent-Driven Interface](../../README.md) turns a request into an interactive banking component. It uses fictional accounts and purchases; transfers only change the demo balances.

## Run locally

1. From the repository root, install dependencies with `npm install`.
2. Set `AI_GATEWAY_API_KEY` in `apps/demo/.env.local` for live replies. Requests send chat and component data to Vercel AI Gateway and may incur model charges. Use fictional information only.
3. For the interactive map, set `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` in the same file to a public Mapbox token. The browser requests map tiles from Mapbox. If the map is unavailable or no token is set, you can still browse the same purchases in the location list.
4. Run `npm run dev:demo` from the root and open `/demo` on the printed local URL (normally [localhost:3000/demo](http://localhost:3000/demo)).

## Preview a component

Open `/demo/idi` on the same server and choose a scenario. Change the input with the controls above the chat, or select **JSON** to edit it directly; each valid change restarts the chat. The explorer uses the real Future Bank chat with a separate, model-free endpoint; it does not need `AI_GATEWAY_API_KEY`. **Reset** restarts the chat with fresh bank balances and in-memory pins. The address bar links to the current named scenario. Try [Prefilled transfer](http://localhost:3000/demo/idi?component=transfer&scenario=prefilled) on the default port.

The same scenarios drive the [component tests](src/components/idi/transfer.graphic.test.tsx), which render the chat at a scenario and check what each interaction sends without a model. Run them with `npm test` from the root.

## Try it

- **“How much did I spend on groceries this month?”** See the total and the purchases behind it. Choose **View purchase map** to see those purchases by location without changing your filters.
- **“Where did I buy groceries last month?”** Select a map marker or use the **Purchase locations** list. Open a purchase for details, then choose **Close details** to return to the purchase map with the same filters.
- **“Move $50 from checking to savings.”** Edit the amount or accounts and review the projected balances. Confirm to update the two accounts and see a receipt, or cancel to leave them unchanged.

Pin **Spending** to reuse its filters. Refreshing resets the chat and balances, but pins stay in this browser. Reopening a transfer restores its settings, not its confirmation or receipt.

The [definition registry](src/components/idi/component-definitions.ts) lists the available components, and the [graphic registry](src/components/idi/component-graphics.ts) renders them. The [demo API route](src/app/api/idi/route.ts) uses the [demo agent](src/app/api/idi/agent.ts) for live replies and acknowledges component updates without saving chat history.
