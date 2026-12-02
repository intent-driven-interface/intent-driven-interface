# Future Bank

Future Bank shows how [Intent-Driven Interface](../../README.md) turns a request into an interactive banking tool. It uses fictional accounts and purchases; transfers only change the demo balances.

## Run locally

1. From the repository root, install dependencies with `npm install`.
2. Set `AI_GATEWAY_API_KEY` in `apps/demo/.env.local` for live replies. Requests send chat and component data to Vercel AI Gateway and may incur model charges. Use fictional information only.
3. For the interactive map, set `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` in the same file to a public Mapbox token. The browser requests map tiles from Mapbox. If the map is unavailable or no token is set, you can still browse the same purchases in the location list.
4. Run `npm run dev:demo` from the root and open `/demo` on the printed local URL (normally [localhost:3000/demo](http://localhost:3000/demo)).

## Try it

- **“How much did I spend on groceries this month?”** See the total and the purchases behind it. Choose **View purchase map** to see those purchases by location without changing your filters.
- **“Where did I buy groceries last month?”** Select a map marker or use the **Purchase locations** list. Open a purchase for details, then choose **Close details** to return to the purchase map with the same filters.
- **“Move $50 from checking to savings.”** Edit the amount or accounts and review the projected balances. Confirm to update the two accounts and see a receipt, or cancel to leave them unchanged.

Pin a spending view to reuse its filters. Refreshing resets the chat and balances, but pins stay in this browser. Reopening a transfer restores its settings, not its confirmation or receipt.

The [component registry](src/components/idi/component-schemas.ts) defines the available views. The [demo API route](src/app/api/idi/route.ts) uses the [demo agent](src/app/api/idi/agent.ts) for live replies and acknowledges component updates without saving chat history.
