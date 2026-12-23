/**
 * Maintenance Mode — native EmDash plugin.
 *
 * The plugin provides the settings (Plugins → Maintenance Mode in the admin).
 * The gate itself is an Astro middleware, exported from
 * "emdash-plugin-maintenance-mode/middleware", because plugin hooks cannot
 * replace a page response. Wire it into src/middleware.ts.
 */
import { definePlugin } from "emdash";

export const PLUGIN_ID = "maintenance-mode";
const DISPLAY_NAME = "Maintenance Mode";
const VERSION = "0.1.0";

const ADMIN_ENTRY = "emdash-plugin-maintenance-mode/admin";
// A custom page, because settingsSchema has no image or rich-text field types.
const PAGES = [{ path: "/settings", label: DISPLAY_NAME, icon: "settings" }];

/** @returns {import("emdash").PluginDescriptor} */
export function maintenanceModePlugin() {
	return {
		id: PLUGIN_ID,
		displayName: DISPLAY_NAME,
		version: VERSION,
		format: "native",
		entrypoint: "emdash-plugin-maintenance-mode",
		adminEntry: ADMIN_ENTRY,
		adminPages: PAGES,
	};
}

export function createPlugin() {
	return definePlugin({
		id: PLUGIN_ID,
		displayName: DISPLAY_NAME,
		description: "Show a maintenance notice to visitors who are not logged in.",
		version: VERSION,
		admin: { entry: ADMIN_ENTRY, pages: PAGES },
		routes: {
			// GET -> { settings }, POST { enabled, title, message, logo, retryAfterMinutes }
			settings: {
				permission: "plugins:manage",
				handler: async (ctx) => {
					const keys = ["enabled", "title", "message", "logo", "retryAfterMinutes"];
					if (ctx.request.method !== "POST") {
						const values = await Promise.all(keys.map((k) => ctx.kv.get(`settings:${k}`)));
						return { settings: Object.fromEntries(keys.map((k, i) => [k, values[i]])) };
					}
					const input = ctx.input && typeof ctx.input === "object" ? ctx.input : {};
					const minutes = Math.round(Number(input.retryAfterMinutes));
					const logo = input.logo && typeof input.logo.url === "string" ? input.logo : null;
					const next = {
						enabled: input.enabled === true,
						title: String(input.title ?? "").slice(0, 200),
						message: Array.isArray(input.message) ? input.message : [],
						logo: logo && { url: logo.url, alt: String(logo.alt ?? "") },
						retryAfterMinutes: minutes >= 1 && minutes <= 10080 ? minutes : 60,
					};
					for (const k of keys) await ctx.kv.set(`settings:${k}`, next[k]);
					return { settings: next };
				},
			},
		},
	});
}

export default createPlugin;
