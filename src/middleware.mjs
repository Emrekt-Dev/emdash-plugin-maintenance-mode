import { getPluginSettings } from "emdash";

const PLUGIN_ID = "maintenance-mode";
const TTL_MS = 5000;

const DEFAULTS = {
	enabled: false,
	title: "Back soon",
	message: "We're doing some maintenance. Please check back shortly.",
	retryAfterMinutes: 60,
};

// Paths that must stay reachable so an admin can log in and turn the mode off.
const ALWAYS_ALLOWED = ["/_emdash", "/_astro", "/_image"];

export function escapeHtml(s) {
	return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Links and images may only point at web, mail, phone or same-site addresses.
function safeUrl(url) {
	const u = String(url ?? "").trim();
	return /^(https?:|mailto:|tel:|\/(?!\/)|#)/i.test(u) ? escapeHtml(u) : "";
}

const MARK_TAGS = { strong: "strong", em: "em", underline: "u", "strike-through": "s", code: "code", superscript: "sup", subscript: "sub" };

function renderSpans(block) {
	const links = new Map((block.markDefs ?? []).map((d) => [d._key, d]));
	return (block.children ?? [])
		.map((span) => {
			let html = escapeHtml(span.text ?? "").replace(/\n/g, "<br>");
			for (const mark of span.marks ?? []) {
				const tag = MARK_TAGS[mark];
				const href = safeUrl(links.get(mark)?.href);
				if (tag) html = `<${tag}>${html}</${tag}>`;
				else if (href) html = `<a href="${href}">${html}</a>`;
			}
			return html;
		})
		.join("");
}

/** Render the notice message: Portable Text, or a plain string saved by the old form. */
export function renderMessage(message) {
	if (!Array.isArray(message)) return `<p>${escapeHtml(message ?? "").replace(/\n/g, "<br>")}</p>`;
	let html = "";
	const lists = [];
	const closeLists = (depth) => {
		while (lists.length > depth) html += `</li></${lists.pop()}>`;
	};
	for (const block of message) {
		if (block._type === "block" && block.listItem) {
			const tag = block.listItem === "number" ? "ol" : "ul";
			const level = block.level ?? 1;
			closeLists(level);
			if (lists.length === level && lists[level - 1] !== tag) closeLists(level - 1);
			if (lists.length === level) html += "</li><li>";
			while (lists.length < level) {
				lists.push(tag);
				html += `<${tag}><li>`;
			}
			html += renderSpans(block);
			continue;
		}
		closeLists(0);
		if (block._type === "block") {
			const tag = /^(h[1-6]|blockquote)$/.test(block.style) ? block.style : "p";
			html += `<${tag}>${renderSpans(block) || "<br>"}</${tag}>`;
		} else if (block._type === "image") {
			const src = safeUrl(block.asset?.url);
			if (src) html += `<img src="${src}" alt="${escapeHtml(block.alt ?? "")}">`;
		} else if (block._type === "break") {
			html += "<hr>";
		}
	}
	closeLists(0);
	return html;
}

export function renderNotice({ title, message, logo }) {
	const logoUrl = safeUrl(logo?.url);
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)}</title>
<style>
html,body{height:100%;margin:0}
body{display:flex;align-items:center;justify-content:center;background:#fff;color:#111;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;padding:24px;box-sizing:border-box}
main{max-width:34rem}
h1{font-size:1.5rem;font-weight:600;margin:0 0 .5rem}
.logo{max-width:240px;max-height:96px;margin:0 auto 1.5rem;display:block}
.message{color:#555}
.message p{margin:0 0 .75rem}
.message img{max-width:100%;height:auto}
.message ul,.message ol{display:inline-block;text-align:left;margin:0 0 .75rem}
a{color:inherit}
@media (prefers-color-scheme:dark){body{background:#000;color:#f2f2f2}.message{color:#aaa}}
</style>
</head>
<body>
<main>
${logoUrl ? `<img class="logo" src="${logoUrl}" alt="${escapeHtml(logo.alt ?? "")}">` : ""}
<h1>${escapeHtml(title)}</h1>
<div class="message">${renderMessage(message)}</div>
</main>
</body>
</html>`;
}

async function defaultGetSettings() {
	return getPluginSettings(PLUGIN_ID);
}

/**
 * Astro middleware. Put it after EmDash's own middleware (any user
 * middleware in src/middleware.ts already runs after it) so that
 * `context.locals.user` is populated for logged-in visitors.
 *
 * @param {{ getSettings?: () => Promise<Record<string, unknown>>, now?: () => number }} [options]
 */
export function maintenanceMode(options = {}) {
	const getSettings = options.getSettings ?? defaultGetSettings;
	const now = options.now ?? Date.now;
	let cached = null;
	let cachedAt = 0;

	async function settings() {
		if (cached && now() - cachedAt < TTL_MS) return cached;
		try {
			cached = { ...DEFAULTS, ...(await getSettings()) };
		} catch {
			// Fail open: a settings read error must never take the site down.
			cached = { ...DEFAULTS };
		}
		cachedAt = now();
		return cached;
	}

	return async (context, next) => {
		const { pathname } = new URL(context.request.url);
		if (ALWAYS_ALLOWED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return next();
		if (context.locals.user) return next();

		const s = await settings();
		if (s.enabled !== true) return next();

		const minutes = Number(s.retryAfterMinutes);
		return new Response(renderNotice({ title: String(s.title), message: s.message, logo: s.logo }), {
			status: 503,
			headers: {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": "no-store",
				"Retry-After": String(Math.round((Number.isFinite(minutes) && minutes > 0 ? minutes : 60) * 60)),
				"X-Robots-Tag": "noindex, nofollow",
			},
		});
	};
}

export default maintenanceMode;
