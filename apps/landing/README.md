# Landing

The project's landing page: a scripted showcase of an IDI conversation. It needs no demo backend or credentials.

## Run locally

From the repository root after `npm ci`:

```sh
npm run dev:landing
```

## Browser tests

The end-to-end tests live in `tests/*.e2e.ts`. Install the browsers once, then run the suite from the repository root:

```sh
npx playwright install chromium firefox webkit
npm run test:landing
```

The suite builds and serves the landing app on a free port on `127.0.0.1`, so separate worktrees can run it concurrently. To request a specific port, use `LANDING_E2E_PORT=3101 npm run test:landing`. It checks navigation, autoplay, stop and replay, keyboard pinning, and motion preference changes in desktop, tablet, and phone Chromium, desktop Firefox, and WebKit with iPhone emulation. Phone checks also cover a 320px viewport and rotation across the sidebar breakpoint.

To run just one project, use `npm run test:landing -- --project=phone-webkit`. Other project names are `desktop`, `tablet`, `mobile`, and `desktop-firefox`.

Layout checks run in every engine. Screenshot comparisons use macOS Chromium because the page uses system fonts. After an intentional design change, regenerate the three workspace previews on macOS and review the image diffs:

```sh
npm run test:landing -- --grep 'showcase screenshot' --update-snapshots
```
