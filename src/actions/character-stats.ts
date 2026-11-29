import streamDeck, {
	action,
	type DidReceiveSettingsEvent,
	type KeyAction as StreamDeckKeyAction,
	type KeyDownEvent,
	type WillAppearEvent,
	type WillDisappearEvent,
	SingletonAction,
} from "@elgato/streamdeck";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lookupCharacter, type CharacterStats } from "../aion2-api";

import { keyFace, keyLabel } from "./key-art";

type Settings = {
	characterName?: string;
	region?: string;
	server?: string;
	refreshMinutes?: number;
	lastCharacterKey?: string;
	lastCombatPower?: number;
	lastGearScore?: number;
	lastUpdatedAt?: string;
	lastCharacterStats?: CharacterStats;
};

type KeyInstance = StreamDeckKeyAction<Settings>;
type ConnectionStatus = "checking" | "online" | "offline";
type KeyInstanceState = {
	action: KeyInstance;
	settings: Settings;
	interval?: NodeJS.Timeout;
	debounce?: NodeJS.Timeout;
	lastStats?: CharacterStats;
	lastUpdatedAt?: Date;
	connection: ConnectionStatus;
};
const instances = new Map<string, KeyInstanceState>();

function profileSettingsKey(settings: Settings): string {
	return `${(settings.region || "eu").toLocaleLowerCase()}:${(settings.server || "").trim().toLocaleLowerCase()}:${(settings.characterName || "").trim().toLocaleLowerCase()}`;
}

function savedHistory(settings: Settings): { lastStats?: CharacterStats; lastUpdatedAt?: Date } {
	if (settings.lastCharacterKey !== profileSettingsKey(settings)) return {};
	const stored = settings.lastCharacterStats;
	let lastStats: CharacterStats | undefined;
	if (stored && Number.isFinite(stored.combatPower) && Number.isFinite(stored.gearScore)) {
		lastStats = stored;
	} else if (Number.isFinite(settings.lastCombatPower) && Number.isFinite(settings.lastGearScore)) {
		lastStats = {
			name: settings.characterName?.trim() || "AION 2",
			region: (settings.region || "eu") as CharacterStats["region"],
			serverName: settings.server?.trim() || "—",
			className: "AION 2",
			level: 0,
			combatPower: Number(settings.lastCombatPower),
			gearScore: Number(settings.lastGearScore),
		};
	}
	if (!lastStats) return {};
	const lastUpdatedAt = settings.lastUpdatedAt ? new Date(settings.lastUpdatedAt) : undefined;
	return {
		lastStats,
		lastUpdatedAt: lastUpdatedAt && Number.isFinite(lastUpdatedAt.getTime()) ? lastUpdatedAt : undefined,
	};
}

function formatNumber(value: number): string {
	return new Intl.NumberFormat("de-DE").format(value);
}

const iconCache = new Map<string, string>();

function iconData(fileName: string): string {
	const cached = iconCache.get(fileName);
	if (cached) return cached;
	const filePath = join(__dirname, "..", "imgs", "aion2", fileName);
	const data = `data:image/png;base64,${readFileSync(filePath).toString("base64")}`;
	iconCache.set(fileName, data);
	return data;
}

function classInfo(className: string): { icon: string; label: string } {
	const key = className.trim().toLocaleLowerCase().replace(/[\s_-]/g, "");
	const classes: Record<string, { icon: string; label: string }> = {
		assassin: { icon: "class_icon_assassin.png", label: "ASSASSINE" },
		assassine: { icon: "class_icon_assassin.png", label: "ASSASSINE" },
		chanter: { icon: "class_icon_chanter.png", label: "KANTOR" },
		kantor: { icon: "class_icon_chanter.png", label: "KANTOR" },
		cleric: { icon: "class_icon_cleric.png", label: "KLERIKER" },
		kleriker: { icon: "class_icon_cleric.png", label: "KLERIKER" },
		elementalist: { icon: "class_icon_elementalist.png", label: "ELEMENTARMAGIER" },
		spiritmaster: { icon: "class_icon_elementalist.png", label: "ELEMENTARMAGIER" },
		elementarmagier: { icon: "class_icon_elementalist.png", label: "ELEMENTARMAGIER" },
		gladiator: { icon: "class_icon_gladiator.png", label: "GLADIATOR" },
		ranger: { icon: "class_icon_ranger.png", label: "JÄGER" },
		jaeger: { icon: "class_icon_ranger.png", label: "JÄGER" },
		jager: { icon: "class_icon_ranger.png", label: "JÄGER" },
		sorcerer: { icon: "class_icon_sorcerer.png", label: "ZAUBERER" },
		zauberer: { icon: "class_icon_sorcerer.png", label: "ZAUBERER" },
		templar: { icon: "class_icon_templar.png", label: "TEMPLER" },
		templer: { icon: "class_icon_templar.png", label: "TEMPLER" },
	};
	return classes[key] ?? { icon: "", label: className.toLocaleUpperCase() };
}

function updateTime(date?: Date): string {
	if (!date) return "--:--";
	return new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function statChange(current: number, previous: number | undefined, connection: ConnectionStatus): { label: string; color: string } {
	if (connection === "offline") return { label: "ALT", color: "#ff8888" };
	if (connection === "checking") return { label: "…", color: "#e6c67a" };
	if (previous === undefined) return { label: "NEU", color: "#8194a1" };
	const difference = current - previous;
	if (difference === 0) return { label: "—", color: "#8194a1" };
	return difference > 0
		? { label: `▲ +${formatNumber(difference)}`, color: "#8df0a4" }
		: { label: `▼ -${formatNumber(Math.abs(difference))}`, color: "#ff8888" };
}

function statRow(
	y: number,
	label: string,
	value: string,
	icon: string,
	color: string,
	change: ReturnType<typeof statChange>,
): string {
	const numberWidth = Array.from(value).reduce((width, digit) => width + (digit === "." ? 0.28 : 0.56), 0);
	const numberSize = Math.min(26, Math.floor(87 / numberWidth));
	const changeSize = Math.min(9, Math.floor(92 / change.label.length));
	return `<rect x="8" y="${y}" width="128" height="38" rx="7" fill="#090f19" fill-opacity=".68"/>
<image x="12" y="${y + 6}" width="28" height="28" href="${icon}" preserveAspectRatio="xMidYMid meet"/>
<text x="44" y="${y + 12}" fill="${color}" font-size="8.5">${label}</text>
<text x="131" y="${y + 12}" fill="${change.color}" text-anchor="end" font-size="${changeSize}">${change.label}</text>
<text x="43" y="${y + 33}" fill="#f5f8ff" font-size="${numberSize}">${value}</text>`;
}

function statsSvg(data: CharacterStats, previous?: CharacterStats, lastUpdatedAt?: Date, connection: ConnectionStatus = "online"): string {
	const classData = classInfo(data.className);
	const classIcon = classData.icon && iconData(classData.icon);
	const details = data.level > 0 ? `${classData.label} · LV ${data.level}` : "GESPEICHERTER STAND";
	const name = keyLabel(data.name, 21);
	const server = data.serverName.toLocaleUpperCase();
	const serverSize = Math.min(8.5, 88 / Math.min(server.length || 1, 13));
	const nameSize = Math.min(15, Math.floor(148 / Math.min(Array.from(data.name).length || 1, 21)));
	const status = connection === "online" ? "ONLINE" : connection === "offline" ? "OFFLINE" : "PRÜFE";
	const statusColor = connection === "online" ? "#8df0a4" : connection === "offline" ? "#ff9a96" : "#f3cf82";
	const classBadge = classIcon
		? `<image x="9" y="9" width="31" height="31" href="${classIcon}" preserveAspectRatio="xMidYMid meet"/>`
		: '<text x="25" y="27" fill="#9cdef1" font-size="8" text-anchor="middle">AION 2</text>';
	return keyFace("#80def0", `
${classBadge}
<text x="43" y="24" fill="#f5f8ff" font-size="${nameSize}">${name}</text>
<text x="44" y="37" fill="#c3d1e0" font-size="8.5">${keyLabel(details, 25)}</text>
${statRow(45, "KAMPFKRAFT", formatNumber(data.combatPower), iconData("profile_power_icon_pc.png"), "#92e1f5", statChange(data.combatPower, previous?.combatPower, connection))}
${statRow(87, "ITEM-LEVEL", formatNumber(data.gearScore), iconData("profile_level_icon_pc.png"), "#f4cd84", statChange(data.gearScore, previous?.gearScore, connection))}
<text x="10" y="137" fill="#bfd0e1" font-size="${serverSize}">${keyLabel(server, 13)}</text>
<text x="134" y="137" fill="${statusColor}" font-size="8.5" text-anchor="end">${status} · ${updateTime(lastUpdatedAt)}</text>`);
}

function placeholderSvg(message: string, hint = "Taste zum erneuten Laden", footer = "ÖFFENTLICHES PROFIL"): string {
	const titleSize = Math.min(13, Math.floor(205 / Math.min(message.length, 34)));
	return keyFace("#80def0", `
<text x="72" y="29" fill="#9de5f5" font-size="13" text-anchor="middle">AION 2</text>
<path d="M17 40h110" stroke="#465970"/>
<text x="72" y="66" fill="#f5f8ff" font-size="${titleSize}" text-anchor="middle">${keyLabel(message, 34)}</text>
<text x="72" y="88" fill="#bed0e2" font-size="8.8" text-anchor="middle">${keyLabel(hint, 33)}</text>
<text x="72" y="128" fill="#a5bbd0" font-size="8" text-anchor="middle">${keyLabel(footer, 32)}</text>`);
}

function explainError(error: unknown): { title: string; hint: string } {
	const message = error instanceof Error ? error.message : "Unbekannter Fehler beim Laden.";
	if (/nicht gefunden|gefunden, aber nicht auf Server|mehrfach vorhanden|mehrfach gefunden|öffentlich|Schreibweise/i.test(message)) {
		return { title: "PROFIL NICHT GEFUNDEN", hint: "Name, Region & Server prüfen" };
	}
	if (/begrenzt|HTTP 429|HTTP 503|rate limit/i.test(message)) {
		return { title: "ANFRAGE BEGRENZT", hint: "In Kürze erneut laden" };
	}
	if (/keine verbindung|nicht erreichbar|zeitüberschreitung|timeout|fetch failed|internet/i.test(message)) {
		return { title: "VERBINDUNG FEHLT", hint: "Internet prüfen, Taste drücken" };
	}
	if (/nicht verfügbar|enthält keine|ungültige antwort/i.test(message)) {
		return { title: "PROFIL UNVOLLSTÄNDIG", hint: "Öffentliches Profil prüfen" };
	}
	return { title: "AKTUALISIERUNG FEHLGESCHLAGEN", hint: "Details in den Einstellungen" };
}

function setImage(action: KeyInstance, svg: string): void {
	void action.setImage(`data:image/svg+xml,${encodeURIComponent(svg)}`);
}

function settingsMatch(first: Settings, second: Settings): boolean {
	return first.characterName === second.characterName && first.region === second.region && first.server === second.server;
}

async function refresh(action: KeyInstance, settings: Settings): Promise<void> {
	const initial = instances.get(action.id);
	if (initial && settingsMatch(initial.settings, settings)) {
		initial.connection = "checking";
		if (initial.lastStats) setImage(action, statsSvg(initial.lastStats, undefined, initial.lastUpdatedAt, "checking"));
	}
	try {
		const data = await lookupCharacter(settings.characterName ?? "", settings.server ?? "", settings.region ?? "eu");
		const current = instances.get(action.id);
		if (current && !settingsMatch(current.settings, settings)) return;
		const updatedAt = new Date();
		setImage(action, statsSvg(data, current?.lastStats, updatedAt, "online"));
		if (current) {
			current.lastStats = data;
			current.lastUpdatedAt = updatedAt;
			current.connection = "online";
			current.settings = {
				...current.settings,
				...settings,
				lastCharacterKey: profileSettingsKey(settings),
				lastCombatPower: data.combatPower,
				lastGearScore: data.gearScore,
				lastUpdatedAt: updatedAt.toISOString(),
				lastCharacterStats: data,
			};
			try {
				await action.setSettings(current.settings);
			} catch (error) {
				streamDeck.logger.warn(`Werteverlauf konnte nicht gespeichert werden: ${String(error)}`);
			}
		}
		await streamDeck.ui.sendToPropertyInspector({ status: `Verbindung online · Aktualisiert: ${data.name} · ${data.serverName} · ${updatedAt.toLocaleString("de-DE")}` });
	} catch (error) {
		const current = instances.get(action.id);
		if (current && !settingsMatch(current.settings, settings)) return;
		const message = error instanceof Error ? error.message : "Unbekannter Fehler beim Laden.";
		const display = explainError(error);
		const lastSuccess = current?.lastUpdatedAt ? `Letzter Erfolg ${updateTime(current.lastUpdatedAt)}` : "Noch keine erfolgreichen Daten";
		if (current) current.connection = "offline";
		if (current?.lastStats) {
			setImage(action, statsSvg(current.lastStats, undefined, current.lastUpdatedAt, "offline"));
			await streamDeck.ui.sendToPropertyInspector({ status: `Verbindung fehlgeschlagen: ${message} · Zeige gespeicherte Werte (${lastSuccess}).` });
		} else {
			setImage(action, placeholderSvg(display.title, display.hint, lastSuccess));
			await streamDeck.ui.sendToPropertyInspector({ status: `Verbindung fehlgeschlagen: ${message} · ${lastSuccess}` });
		}
		streamDeck.logger.warn(`AION 2 profile lookup failed: ${message}`);
	}
}

function updateInterval(context: string): void {
	const instance = instances.get(context);
	if (!instance) return;
	if (instance.interval) clearInterval(instance.interval);
	if (!instance.settings.characterName?.trim()) {
		instance.interval = undefined;
		return;
	}
	const interval = Math.max(1, Number(instance.settings.refreshMinutes) || 5) * 60_000;
	instance.interval = setInterval(() => {
		void refresh(instance.action, instance.settings);
	}, interval);
}

@action({ UUID: "com.al4st0r12.aion2stats.character" })
export class CharacterStatsAction extends SingletonAction<Settings> {
	override onWillAppear(ev: WillAppearEvent<Settings>): void {
		const action = ev.action as KeyInstance;
		const settings = ev.payload.settings ?? {};
		const history = savedHistory(settings);
		const instance: KeyInstanceState = {
			action,
			settings,
			connection: "checking",
			...history,
		};
		instances.set(action.id, instance);
		if (instance.lastStats) setImage(action, statsSvg(instance.lastStats, undefined, instance.lastUpdatedAt, "checking"));
		else setImage(action, settings.characterName?.trim() ? placeholderSvg("Verbinde …", "Profil wird geladen") : placeholderSvg("Name einstellen"));
		if (settings.characterName?.trim()) void refresh(action, settings);
		updateInterval(action.id);
	}

	override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		const action = ev.action as KeyInstance;
		const instance = instances.get(action.id);
		if (instance?.interval) clearInterval(instance.interval);
		if (instance?.debounce) clearTimeout(instance.debounce);
		instances.delete(action.id);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): void {
		const action = ev.action as KeyInstance;
		const settings = ev.payload.settings ?? {};
		let instance = instances.get(action.id);
		if (!instance) {
			instance = { action, settings, connection: "checking", ...savedHistory(settings) };
			instances.set(action.id, instance);
		} else {
			const profileChanged = !settingsMatch(instance.settings, settings);
			const refreshIntervalChanged = Number(instance.settings.refreshMinutes ?? 5) !== Number(settings.refreshMinutes ?? 5);
			instance.settings = settings;
			const history = savedHistory(settings);
			if (profileChanged) {
				instance.lastStats = history.lastStats;
				instance.lastUpdatedAt = history.lastUpdatedAt;
				instance.connection = "checking";
			} else if (history.lastStats) {
				instance.lastStats = history.lastStats;
				instance.lastUpdatedAt = history.lastUpdatedAt;
			}
			if (!profileChanged && !refreshIntervalChanged) return;
		}
		if (instance.lastStats) setImage(action, statsSvg(instance.lastStats, undefined, instance.lastUpdatedAt, "checking"));
		else setImage(action, settings.characterName?.trim() ? placeholderSvg("Verbinde …", "Profil wird geladen") : placeholderSvg("Name einstellen"));
		updateInterval(action.id);
		if (settings.characterName?.trim()) {
			void streamDeck.ui.sendToPropertyInspector({ status: `Einstellungen gespeichert. Suche „${settings.characterName.trim()}“ …` });
		}
		if (instance.debounce) clearTimeout(instance.debounce);
		instance.debounce = setTimeout(() => {
			const latest = instances.get(action.id);
			if (latest?.settings.characterName?.trim()) void refresh(latest.action, latest.settings);
			else void streamDeck.ui.sendToPropertyInspector({ status: "Bitte den Namen im Feld „Charaktername“ eintragen. Das Feld „Titel“ benennt nur die Taste." });
		}, 700);
	}

	override onKeyDown(ev: KeyDownEvent<Settings>): void {
		void refresh(ev.action as KeyInstance, ev.payload.settings ?? {});
	}
}
