# Flowdock logistics demo

Flowdock is a Next.js demo of [Intent-Driven Interface](../../README.md). Ask for a logistics task in plain language, then work with the component that opens in chat. The demo uses fictional shipments and does not book deliveries, send notifications, or change an account.

## Run locally

From the repository root:

```sh
npm install
npm run dev:demo
```

Open `/demo` on the local URL printed at startup (normally [http://localhost:3000/demo](http://localhost:3000/demo)). In development, use the Agentation toolbar in the bottom-right corner to annotate the UI and copy feedback.

For local AI replies, set `AI_GATEWAY_API_KEY` in `apps/demo/.env.local`. Set `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` there too if you want to use the map. Restart the demo after changing either variable:

```dotenv
AI_GATEWAY_API_KEY=your_ai_gateway_key
NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=your_mapbox_access_token
```

Without Gateway credentials, prompts remain available but won’t get an AI reply. Live AI sends chat and component data to Vercel AI Gateway and may incur model charges. Use fictional data only. If the map can’t load, the component shows the shipment list instead.

## Try the workflows

1. **Change a view and save a draft.** Ask “Show delayed shipments on a map,” switch the status or view, and write a **Dispatch note**. Close the card or open another component to save the note to the chat summary. The note never changes a shipment.
2. **Open a follow-up and return.** From a shipment row or map marker, choose **View details** and then **Back to shipments**. IDI restores the original view settings without calling the model. Details can only open from another component. **Update delivery details** also returns to the view after you confirm or cancel; it isn’t a model tool.
3. **Pin and reopen.** Pin a card after changing its settings. **Open again** uses the current settings from chat history; the pin uses the settings captured when you pinned it. Each opens a new card without bringing along the previous result. Refreshing starts a new chat but keeps your pins.
4. **Compare carriers or draft a delay notification.** Change the deadline to see which quotes qualify, or edit a message and review its final preview. Confirm or cancel to get a summary without a model turn. Reopening a notification restores the draft, not its approval.
5. **Try a model follow-up.** With live AI enabled, ask “Choose an afternoon delivery slot for shp-1 next Friday.” Confirm a sample slot to see the assistant respond to the result without a new prompt.
6. **Try a model-only component.** Ask “Sign me out.” This opens a simulated confirmation. Its summary stays in chat, but can’t be pinned or reopened.

## How it fits together

- `src/components/idi/component-schemas.ts` registers the shared input and output contracts and opening rules. `src/components/idi/components.ts` registers the React views and summaries.
- Chat messages and shipment edits live only in page memory. Only pinned tool settings are saved to local storage.
- `src/app/api/idi/route.ts` passes requests to the demo agent. The agent generates replies to text prompts and acknowledges component-only updates without calling the model or storing messages. Delivery-slot availability uses Europe/Berlin.

See [chat history and pins](../../docs/chat-history-and-pins.md), [follow-up components](../../docs/follow-up-components.md), and the [HTTP API](../../docs/http-api.md).
