# Setting up Maintenance Mode (instructions for coding agents)

You are helping someone add `emdash-plugin-maintenance-mode`: visitors who are not signed in see a maintenance notice.

## Install and register

```sh
pnpm add github:Emrekt-Dev/emdash-plugin-maintenance-mode
```

```js
// astro.config.mjs
import { maintenanceModePlugin } from "emdash-plugin-maintenance-mode";
emdash({ plugins: [maintenanceModePlugin()] });
```

## Middleware (required)

Without this the switch does nothing. In `src/middleware.ts`:

```ts
import { maintenanceMode } from "emdash-plugin-maintenance-mode/middleware";

export const onRequest = maintenanceMode();
```

If the site already has middleware, combine them with `sequence()` from `astro:middleware`. Do not replace it. Restart the dev server, then redeploy. The site must be server-rendered; prerendered pages skip the notice.

## In the admin

**Maintenance Mode**: set the logo, title, message and retry time, then switch it on. Ask the user before switching it on for a live site.

## Check it works

Open the site in a private window: it should return 503 with the notice. Signed-in users see the site as normal, so testing while signed in looks like nothing happened. `/_emdash` stays open so they can sign in and turn it off. Changes take a few seconds to apply.
