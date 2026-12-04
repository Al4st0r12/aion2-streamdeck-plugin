import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ProfileLookupError, type CharacterStats, type ProfileIssue } from "../aion2-api";
import { keyFace, keyLabel } from "./key-art";

type StatusKind = "idle" | "pending" | "online" | "warning" | "error";
export type ProfileStatus = { kind: StatusKind; keyLabel: string; title: string; detail: string; hint: string };

export const idleStatus: ProfileStatus = {
	kind: "idle", keyLabel: "BEREIT", title: "Charakter einstellen",
	detail: "Trage den Charakternamen ein und wähle die Region.", hint: "Name in den Einstellungen",
};

export const pendingStatus: ProfileStatus = {
	kind: "pending", keyLabel: "LÄDT", title: "Profil wird geladen",
	detail: "Die Werte werden von AION 2 abgerufen.", hint: "Werte werden abgefragt",
};

export function onlineStatus(stats: CharacterStats): ProfileStatus {
	return { kind: "online", keyLabel: "ONLINE", title: "Profil geladen", detail: stats.name + " · " + stats.serverName, hint: "" };
}

const issueLabels: Record<ProfileIssue, Omit<ProfileStatus, "detail">> = {
	"missing-name": idleStatus,
	"not-found": { kind: "error", keyLabel: "FEHLT", title: "Profil nicht gefunden", hint: "Name, Region, Server prüfen" },
	ambiguous: { kind: "warning", keyLabel: "SERVER?", title: "Mehrere passende Profile", hint: "Server eintragen" },
	"rate-limited": { kind: "warning", keyLabel: "LIMIT", title: "Zu viele Anfragen", hint: "Später erneut versuchen" },
	connection: { kind: "error", keyLabel: "OFFLINE", title: "Verbindung fehlt", hint: "Internetverbindung prüfen" },
	timeout: { kind: "warning", keyLabel: "TIMEOUT", title: "Zeitüberschreitung", hint: "In Kürze erneut versuchen" },
	unavailable: { kind: "error", keyLabel: "DIENST", title: "Profildienst nicht verfügbar", hint: "Später erneut versuchen" },
	incomplete: { kind: "warning", keyLabel: "DATEN", title: "Profildaten unvollständig", hint: "Später erneut versuchen" },
	rejected: { kind: "error", keyLabel: "FEHLER", title: "Anfrage abgelehnt", hint: "Region und Server prüfen" },
};

export function failedStatus(error: unknown): ProfileStatus {
	if (error instanceof ProfileLookupError) return { ...issueLabels[error.issue], detail: error.message };
	return {
		kind: "error", keyLabel: "FEHLER", title: "Abruf fehlgeschlagen",
		detail: "Das Profil konnte nicht geladen werden. Drücke die Taste zum erneuten Abruf.",
		hint: "Details in den Einstellungen",
	};
}

const statusColors: Record<StatusKind, string> = {
	idle: "#a6bed6",
	pending: "#f6d487",
	online: "#a3f0b9",
	warning: "#f6d487",
	error: "#ffaba6",
};
const formatNumber = new Intl.NumberFormat("de-DE");
const formatTime = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
const keyAccent = "#86d9ed";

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

function statChange(current: number, previous?: number): { label: string; color: string } {
	if (previous === undefined) return { label: "NEU", color: "#b4c6d9" };
	const difference = current - previous;
	if (difference === 0) return { label: "—", color: "#b4c6d9" };
	return difference > 0
		? { label: "▲ +" + formatNumber.format(difference), color: "#a3f0b9" }
		: { label: "▼ −" + formatNumber.format(Math.abs(difference)), color: "#ffaba6" };
}

function fitText(value: string, width: number, largestFont: number): number {
	const units = Array.from(value).reduce((sum, character) => {
		if (/[ .,·]/.test(character)) return sum + 0.30;
		if (/[MW]/.test(character) || character.codePointAt(0)! > 0x2dff) return sum + 1;
		return sum + (/[A-ZÄÖÜ]/.test(character) ? 0.74 : 0.64);
	}, 0);
	return Math.min(largestFont, Math.floor(width / units));
}

function statRow(y: number, label: string, value: number, icon: string, color: string, previous?: number): string {
	const formatted = formatNumber.format(value);
	const numberWidth = Array.from(formatted).reduce((width, digit) => width + (digit === "." || digit === "," ? 0.28 : 0.56), 0);
	const numberSize = Math.min(27, Math.floor(90 / numberWidth));
	const change = statChange(value, previous);
	const changeSize = fitText(change.label, 32, 10);
	return `<rect x="7" y="${y}" width="130" height="36" rx="8" fill="#0b1321" stroke="#314459"/>
<path d="M8 ${y + 9}v18" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
<image x="13" y="${y + 8}" width="22" height="22" href="${icon}" preserveAspectRatio="xMidYMid meet"/>
<text x="40" y="${y + 10}" fill="${color}" font-size="8.5">${label}</text>
<text x="130" y="${y + 10}" fill="${change.color}" text-anchor="end" font-size="${changeSize}">${change.label}</text>
<text x="39" y="${y + 32}" fill="#f7faff" font-size="${numberSize}">${formatted}</text>`;
}

function footer(server: string, status: ProfileStatus, lastUpdatedAt?: Date): string {
	const serverName = server.toLocaleUpperCase() || "—";
	const serverSize = fitText(Array.from(serverName).slice(0, 12).join(""), 47, 9);
	const statusColor = statusColors[status.kind];
	return `<rect x="7" y="117" width="130" height="22" rx="6" fill="#17283c"/>
<path d="M60 121v14M104 121v14" stroke="#3b536b"/>
<g fill="#bdcfe1" font-size="6.8">
  <text x="11" y="125">SERVER</text>
  <text x="65" y="125">STATUS</text>
  <text x="132" y="125" text-anchor="end">ABRUF</text>
</g>
<text x="11" y="135" fill="#eef5fc" font-size="${serverSize}">${keyLabel(serverName, 12)}</text>
<circle cx="67" cy="132" r="1.7" fill="${statusColor}"/>
<text x="71" y="135" fill="${statusColor}" font-size="7.5">${status.keyLabel}</text>
<text x="132" y="135" fill="#eef5fc" font-size="9" text-anchor="end">${lastUpdatedAt ? formatTime.format(lastUpdatedAt) : "—"}</text>`;
}

export function statsSvg(
	data: CharacterStats,
	status: ProfileStatus,
	previous?: CharacterStats,
	lastUpdatedAt?: Date,
): string {
	const classData = classInfo(data.className);
	const classIcon = classData.icon && iconData(classData.icon);
	const details = data.level > 0 ? classData.label + " · LV " + data.level : "GESPEICHERTER STAND";
	const nameSize = fitText(Array.from(data.name).slice(0, 21).join(""), 92, 15);
	const classBadge = classIcon
		? `<image x="9" y="7" width="29" height="29" href="${classIcon}" preserveAspectRatio="xMidYMid meet"/>`
		: '<text x="23" y="25" fill="#aee9f8" font-size="8" text-anchor="middle">AION 2</text>';
	return keyFace(keyAccent, `
${classBadge}
<text x="42" y="20" fill="#f5f8ff" font-size="${nameSize}">${keyLabel(data.name, 21)}</text>
<text x="43" y="32" fill="#d0deec" font-size="${fitText(details, 91, 8.5)}">${keyLabel(details, 25)}</text>
${statRow(39, "KAMPFKRAFT", data.combatPower, iconData("profile_power_icon_pc.png"), "#a4eafb", previous?.combatPower)}
${statRow(78, "ITEM-LEVEL", data.gearScore, iconData("profile_level_icon_pc.png"), "#ffda94", previous?.gearScore)}
${footer(data.serverName, status, lastUpdatedAt)}`);
}

export function profileImageSvg(
	data: CharacterStats,
	status: ProfileStatus,
	imageDataUri?: string,
	message = "PROFILBILD NICHT VERFÜGBAR",
): string {
	const classData = classInfo(data.className);
	const classIcon = classData.icon ? iconData(classData.icon) : "";
	const identity = keyLabel(data.serverName + " · " + classData.label, 25);
	const name = keyLabel(data.name, 18);
	const messageSize = fitText(message, 116, 10);
	const content = imageDataUri
		? [
			'<image x="7" y="7" width="130" height="130" href="', imageDataUri,
			'" preserveAspectRatio="xMidYMid slice" clip-path="url(#profileCrop)"/>',
			'<rect x="7" y="7" width="130" height="25" rx="10" fill="#08111c" opacity=".8"/>',
			'<rect x="7" y="103" width="130" height="34" fill="url(#profileShade)"/>',
			'<text x="72" y="23" fill="#f3d991" font-size="8" text-anchor="middle">AION 2 · PROFILBILD</text>',
			'<text x="72" y="117" fill="#ffffff" font-size="11" text-anchor="middle">', name, '</text>',
			'<text x="72" y="128" fill="#d6e2ed" font-size="7.5" text-anchor="middle">', identity, '</text>',
			'<text x="72" y="136" fill="', statusColors[status.kind], '" font-size="6.3" text-anchor="middle">DRÜCKEN: ZURÜCK ZU WERTEN</text>',
		].join("")
		: [
			'<rect x="7" y="7" width="130" height="130" rx="11" fill="#111b2b" stroke="#405064"/>',
			classIcon
				? '<image x="47" y="20" width="50" height="50" href="' + classIcon + '" preserveAspectRatio="xMidYMid meet"/>'
				: '<text x="72" y="49" fill="#aee9f8" font-size="11" text-anchor="middle">AION 2</text>',
			'<text x="72" y="87" fill="#f5f8ff" font-size="11" text-anchor="middle">', name, '</text>',
			'<text x="72" y="100" fill="#d6e2ed" font-size="7.5" text-anchor="middle">', identity, '</text>',
			'<text x="72" y="117" fill="#f3d991" font-size="', String(messageSize), '" text-anchor="middle">', keyLabel(message, 28), '</text>',
			'<text x="72" y="132" fill="#bdcfe1" font-size="6.3" text-anchor="middle">DRÜCKEN: ZURÜCK ZU WERTEN</text>',
		].join("");
	return keyFace("#d5ba74", content, [
		'<clipPath id="profileCrop"><rect x="7" y="7" width="130" height="130" rx="11"/></clipPath>',
		'<linearGradient id="profileShade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#08111c" stop-opacity="0"/><stop offset="1" stop-color="#08111c" stop-opacity=".96"/></linearGradient>',
	].join(""));
}

export function placeholderSvg(status: ProfileStatus, server: string): string {
	const title = status.title.toLocaleUpperCase();
	const titleSize = Math.min(12.5, 194 / Math.min(title.length, 32));
	return keyFace(keyAccent, `
<text x="72" y="30" fill="#aee9f8" font-size="13" text-anchor="middle">AION 2</text>
<path d="M17 42h110" stroke="#465970"/>
<text x="72" y="69" fill="${statusColors[status.kind]}" font-size="${titleSize}" text-anchor="middle">${keyLabel(title, 32)}</text>
<text x="72" y="90" fill="#d0deec" font-size="8.8" text-anchor="middle">${keyLabel(status.hint, 31)}</text>
${footer(server, status)}`);
}
