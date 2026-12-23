import * as React from "react";
import { MediaPickerModal, PortableTextEditor } from "@emdash-cms/admin";
import { Button, Input, Loader, Surface, Switch, Banner, Text } from "@cloudflare/kumo";
import { FloppyDiskIcon, ImageIcon, TrashIcon } from "@phosphor-icons/react";
import { apiFetch } from "emdash/plugin-utils";
import type { PluginAdminExports } from "emdash";

const URL = "/_emdash/api/plugins/maintenance-mode/settings";

interface Settings {
	enabled: boolean;
	title: string;
	message: any[];
	logo: { url: string; alt: string } | null;
	retryAfterMinutes: number;
}

// The old form stored the message as plain text: one paragraph per line.
function toBlocks(message: unknown): any[] {
	if (Array.isArray(message)) return message;
	const text = typeof message === "string" ? message : "We're doing some maintenance. Please check back shortly.";
	return text.split("\n").map((line, i) => ({
		_type: "block",
		_key: `line${i}`,
		style: "normal",
		markDefs: [],
		children: [{ _type: "span", _key: `span${i}`, text: line, marks: [] }],
	}));
}

async function request(body?: Settings): Promise<any> {
	const res = await apiFetch(URL, body
		? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
		: undefined);
	if (!res.ok) throw new Error(`Request failed (${res.status})`);
	return (await res.json()).data.settings;
}

// Layout uses inline styles: the admin ships precompiled CSS, so new utility
// classes written here would not exist in it.
const card: React.CSSProperties = { padding: 20, display: "grid", gap: 16 };

function SettingsPage() {
	const [settings, setSettings] = React.useState<Settings | null>(null);
	const [status, setStatus] = React.useState("");
	const [picking, setPicking] = React.useState(false);
	const [saving, setSaving] = React.useState(false);

	React.useEffect(() => {
		request().then(
			(s) =>
				setSettings({
					enabled: s.enabled === true,
					title: s.title ?? "Back soon",
					message: toBlocks(s.message),
					logo: s.logo ?? null,
					retryAfterMinutes: s.retryAfterMinutes ?? 60,
				}),
			(e) => setStatus(e.message),
		);
	}, []);

	if (!settings) {
		return status ? <Banner role="alert" variant="error" description={status} /> : <Loader />;
	}

	const set = (patch: Partial<Settings>) => {
		setSettings((s) => ({ ...s!, ...patch }));
		setStatus("");
	};
	const save = () => {
		setSaving(true);
		setStatus("");
		request(settings)
			.then(() => setStatus("Saved"), (e) => setStatus(e.message))
			.finally(() => setSaving(false));
	};

	return (
		<div style={{ maxWidth: 800, display: "grid", gap: 20 }}>
			<div>
				<div style={{ marginBottom: 4 }}>
				<Text variant="heading1" as="h1">Maintenance Mode</Text>
			</div>
				<Text variant="secondary">
					Visitors who are not logged in see only the notice below. Logged-in users see the site as normal.
				</Text>
			</div>

			<Surface className="rounded-lg" style={card}>
				<Switch label="Maintenance mode" checked={settings.enabled} onCheckedChange={(enabled) => set({ enabled })} />
			</Surface>

			<Surface className="rounded-lg" style={card}>
				<div style={{ display: "grid", gap: 8, justifyItems: "start" }}>
					<span className="text-base font-medium text-kumo-default">Logo</span>
					{settings.logo && (
						<img src={settings.logo.url} alt={settings.logo.alt} style={{ maxWidth: 240, maxHeight: 96 }} />
					)}
					<div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
						<Button type="button" variant="secondary" icon={ImageIcon} onClick={() => setPicking(true)}>
							{settings.logo ? "Change logo" : "Choose logo"}
						</Button>
						{settings.logo && (
							<Button type="button" variant="secondary-destructive" icon={TrashIcon} onClick={() => set({ logo: null })}>
								Remove
							</Button>
						)}
					</div>
					<MediaPickerModal
						open={picking}
						onOpenChange={setPicking}
						mimeTypeFilter="image/"
						title="Choose logo"
						onSelect={(item) => set({ logo: { url: item.url, alt: item.alt ?? "" } })}
					/>
				</div>

				<Input label="Notice title" className="w-full" value={settings.title} onChange={(e) => set({ title: e.target.value })} />

				<div style={{ display: "grid", gap: 8 }}>
					<span className="text-base font-medium text-kumo-default" id="notice-message">Notice message</span>
					<PortableTextEditor
						aria-labelledby="notice-message"
						value={settings.message}
						onChange={(message) => set({ message })}
					/>
				</div>

				<Input
					label="Retry-After (minutes)"
					description="Sent to search engines and crawlers with the 503 response."
					className="w-full"
					type="number"
					min={1}
					max={10080}
					value={String(settings.retryAfterMinutes)}
					onChange={(e) => set({ retryAfterMinutes: Number(e.target.value) })}
				/>
			</Surface>

			<div style={{ display: "flex", gap: 12, alignItems: "center" }}>
				<Button type="button" variant="primary" icon={FloppyDiskIcon} loading={saving} disabled={saving} onClick={save}>
					Save settings
				</Button>
				<span role="status">
					<Text variant="secondary" as="span">{status}</Text>
				</span>
			</div>
		</div>
	);
}

export const pages: PluginAdminExports["pages"] = {
	"/settings": SettingsPage,
};
