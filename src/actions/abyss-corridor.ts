import {
	action,
	type DidReceiveSettingsEvent,
	type KeyAction as StreamDeckKeyAction,
	type WillAppearEvent,
	type WillDisappearEvent,
	SingletonAction,
} from "@elgato/streamdeck";

import { escapeXml, keyFace } from "./key-art";
import { eventTimeZones } from "./shugo-timer";

type AbyssSettings = { region?: string };
type AbyssKey = StreamDeckKeyAction<AbyssSettings>;
type AbyssInstance = { action: AbyssKey; settings: AbyssSettings; interval?: NodeJS.Timeout; lastFrame?: string };
type ZonedParts = { year: number; month: number; day: number; weekday: string; hour: number; minute: number; second: number };

const dayMilliseconds = 86_400_000;
const siegeDays = new Set([4, 6]); // Thursday and Saturday in the current Global schedule.

function zonedParts(date: Date, timeZone: string): ZonedParts {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		weekday: "short",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		hourCycle: "h23",
	}).formatToParts(date);
	const value = (type: string): string => parts.find((part) => part.type === type)?.value ?? "0";
	return {
		year: Number(value("year")),
		month: Number(value("month")),
		day: Number(value("day")),
		weekday: value("weekday"),
		hour: Number(value("hour")),
		minute: Number(value("minute")),
		second: Number(value("second")),
	};
}

function localTimeAsDate(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): Date {
	const desiredWallTime = Date.UTC(year, month - 1, day, hour, minute);
	let guess = desiredWallTime;
	for (let attempt = 0; attempt < 4; attempt++) {
		const actual = zonedParts(new Date(guess), timeZone);
		const actualWallTime = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
		const correction = desiredWallTime - actualWallTime;
		guess += correction;
		if (correction === 0) break;
	}
	return new Date(guess);
}

function nextArtifactSiege(now: Date, timeZone: string): Date {
	const localNow = zonedParts(now, timeZone);
	const localMidnightAsUtc = Date.UTC(localNow.year, localNow.month - 1, localNow.day);

	for (let offset = 0; offset <= 7; offset++) {
		const localDate = new Date(localMidnightAsUtc + offset * dayMilliseconds);
		if (!siegeDays.has(localDate.getUTCDay())) continue;
		const candidate = localTimeAsDate(
			localDate.getUTCFullYear(),
			localDate.getUTCMonth() + 1,
			localDate.getUTCDate(),
			21,
			0,
			timeZone,
		);
		if (candidate.getTime() > now.getTime()) return candidate;
	}

	throw new Error("Der nächste Artefaktkampf konnte nicht berechnet werden.");
}

function countdownLabel(milliseconds: number): string {
	const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
	const days = Math.floor(totalSeconds / 86_400);
	const hours = Math.floor((totalSeconds % 86_400) / 3_600);
	const minutes = Math.floor((totalSeconds % 3_600) / 60);
	const seconds = totalSeconds % 60;
	if (days > 0) return `${days}T ${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
	if (hours > 0) return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
	return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

function formatScheduledTime(date: Date, timeZone: string): string {
	const parts = new Intl.DateTimeFormat("de-DE", {
		timeZone,
		weekday: "short",
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
	}).formatToParts(date);
	const weekday = (parts.find((part) => part.type === "weekday")?.value ?? "").replace(/\.$/, "").toUpperCase();
	const hour = parts.find((part) => part.type === "hour")?.value ?? "21";
	const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
	return `${weekday} · ${hour}:${minute}`;
}

function renderKey(regionName: string, timeZone: string, now: Date, nextSiege: Date): string {
	const remaining = nextSiege.getTime() - now.getTime();
	const totalSeconds = Math.max(0, Math.ceil(remaining / 1000));
	const critical = totalSeconds <= 30;
	const pulseOn = !critical || Math.floor(now.getTime() / 500) % 2 === 0;
	const accent = critical ? (pulseOn ? "#ff796b" : "#e8c77d") : "#e8c77d";
	const timer = countdownLabel(remaining);
	const timerSize = timer.length > 6 ? 26 : 34;
	const eventTime = formatScheduledTime(nextSiege, timeZone);

	return keyFace(accent, `
<text x="72" y="17" fill="${accent}" font-size="9" text-anchor="middle">ABYSS-KORRIDOR</text>
<text x="72" y="51" fill="#f5f8ff" font-size="${timerSize}" letter-spacing="-.5" text-anchor="middle">${escapeXml(timer)}</text>
<path d="M72 61L94 83L72 105L50 83Z" fill="#0a1422" stroke="${accent}" stroke-width="2" opacity="${critical && !pulseOn ? 0.4 : 1}"/>
<path d="M72 67L88 83L72 99L56 83Z" fill="#17283a" stroke="#9ab4c8" stroke-opacity=".6"/>
<path d="M72 71V95M60 83H84M64 75L80 91M80 75L64 91" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
<circle cx="72" cy="83" r="4" fill="#fff4d2"/>
<text x="72" y="119" fill="#d5e0ed" font-size="8.5" text-anchor="middle">KORRIDORSTATUS</text>
<text x="72" y="130" fill="${accent}" font-size="8.5" text-anchor="middle">IN AION 2 PRÜFEN</text>
<text x="72" y="141" fill="#aebfd0" font-size="7.8" text-anchor="middle">${escapeXml(regionName)} · ${escapeXml(eventTime)}</text>`);
}

function update(instance: AbyssInstance): void {
	const regionKey = eventTimeZones[instance.settings.region ?? "eu"] ? instance.settings.region ?? "eu" : "eu";
	const region = eventTimeZones[regionKey]!;
	const now = new Date();
	const nextSiege = nextArtifactSiege(now, region.zone);
	const frame = [regionKey, nextSiege.getTime(), countdownLabel(nextSiege.getTime() - now.getTime()), Math.floor(now.getTime() / 500) % 2].join(":");
	if (instance.lastFrame === frame) return;
	instance.lastFrame = frame;
	const svg = renderKey(region.name, region.zone, now, nextSiege);
	void instance.action.setImage("data:image/svg+xml," + encodeURIComponent(svg));
}

@action({ UUID: "com.al4st0r12.aion2stats.abyss" })
export class AbyssCorridorAction extends SingletonAction<AbyssSettings> {
	private readonly instances = new Map<string, AbyssInstance>();

	override onWillAppear(ev: WillAppearEvent<AbyssSettings>): void {
		const action = ev.action as AbyssKey;
		const instance: AbyssInstance = { action, settings: ev.payload.settings ?? {} };
		this.instances.set(action.id, instance);
		update(instance);
		instance.interval = setInterval(() => {
			const current = this.instances.get(action.id);
			if (current) update(current);
		}, 500);
	}

	override onWillDisappear(ev: WillDisappearEvent): void {
		const instance = this.instances.get(ev.action.id);
		if (instance?.interval) clearInterval(instance.interval);
		this.instances.delete(ev.action.id);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<AbyssSettings>): void {
		const action = ev.action as AbyssKey;
		let instance = this.instances.get(action.id);
		if (!instance) {
			instance = { action, settings: ev.payload.settings ?? {} };
			this.instances.set(action.id, instance);
		} else {
			instance.settings = ev.payload.settings ?? {};
		}
		update(instance);
	}
}
