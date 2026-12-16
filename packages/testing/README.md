# IDI component testing

Preview IDI components in your host app's chat without a model. Define typed starting inputs once, then use them in the browser or in automated checks.

- `@intent-driven-interface/testing`: `defineScenarios` creates named inputs and seed messages. `createTestEndpoint` acknowledges component updates and records what was sent.
- `@intent-driven-interface/testing/explorer`: `IDIComponentExplorer` lists your registered components, opens named or custom inputs, and renders your chat.

The explorer's chrome uses only grayscale, so it doesn't compete with your components' design. Contributors: see the [explorer color guide](https://github.com/intent-driven-interface/intent-driven-interface/blob/main/packages/testing/src/explorer/color-guide.md).

Follow the [host integration guide](https://github.com/intent-driven-interface/intent-driven-interface/blob/main/docs/component-previews.md) or browse the [Future Bank explorer](https://www.intent-driven-interface.dev/demo/idi).
