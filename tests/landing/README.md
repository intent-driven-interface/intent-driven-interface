# Landing browser tests

Run these commands from the repository root after `npm ci`:

```sh
npx playwright install chromium
npm run test:landing
```

The suite builds the landing app and serves it on `127.0.0.1:3101`. It checks navigation, playback, keyboard pinning, and reduced motion in Chromium at desktop (1440 × 900), tablet (768 × 1024), and mobile (390 × 844) sizes. It does not start the live demo or need API keys.

To run one viewport, use `npm run test:landing -- --project=tablet` (or `desktop` or `mobile`).
