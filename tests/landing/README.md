# Landing browser tests

From the repository root after `npm ci`:

```sh
npx playwright install chromium firefox webkit
npm run test:landing
```

The suite builds and serves the landing app at `127.0.0.1:3101`. No demo backend or credentials are needed. It checks navigation, autoplay, stop and replay, keyboard pinning, and motion preference changes in desktop, tablet, and phone Chromium, desktop Firefox, and WebKit with iPhone emulation. Phone checks also cover a 320px viewport and rotation across the sidebar breakpoint.

To run just one project, use `npm run test:landing -- --project=phone-webkit`. Other project names are `desktop`, `tablet`, `mobile`, and `desktop-firefox`.

Layout checks run in every engine. Screenshot comparisons use macOS Chromium because the page uses system fonts. After an intentional design change, regenerate the three workspace previews on macOS and review the image diffs:

```sh
npm run test:landing -- --grep 'showcase screenshot' --update-snapshots
```
