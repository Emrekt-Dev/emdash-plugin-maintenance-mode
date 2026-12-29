# Maintenance Mode

A plugin for [EmDash CMS](https://emdashcms.com). Show a maintenance notice to visitors who are not logged in.

Using a coding agent to build your site? Point it at [AGENTS.md](AGENTS.md) (in your project: `node_modules/emdash-plugin-maintenance-mode/AGENTS.md`) for setup instructions.

## Install

These are native EmDash plugins: you add them to your site's code.

```sh
pnpm add github:Emrekt-Dev/emdash-plugin-maintenance-mode
```

Add it to `astro.config.mjs`, then restart and redeploy:

```js
import { maintenanceModePlugin } from "emdash-plugin-maintenance-mode";

export default defineConfig({
	integrations: [emdash({ plugins: [maintenanceModePlugin()] })],
});
```

**Also add the middleware** in `src/middleware.ts`. Without it the switch does nothing:

```ts
import { maintenanceMode } from "emdash-plugin-maintenance-mode/middleware";

export const onRequest = maintenanceMode();
```

If you already have middleware, combine them with `sequence()` from `astro:middleware`.

## Use

Open **Maintenance Mode** in the admin, set the logo, title and message, and switch it on. Visitors get a 503 response with `Retry-After`; signed-in users see the site as normal.

## License

[MIT](LICENSE)
