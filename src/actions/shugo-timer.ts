import { spawn } from "node:child_process";
import streamDeck, {
	action,
	type DidReceiveSettingsEvent,
	type KeyAction as StreamDeckKeyAction,
	type WillAppearEvent,
	type WillDisappearEvent,
	SingletonAction,
} from "@elgato/streamdeck";
import { randomUUID } from "node:crypto";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { escapeXml, keyFace } from "./key-art";

type SoundStyle = "soft" | "classic" | "bright";
type EventSettings = {
	region?: string;
	alertMinutes?: number;
	secondAlertMinutes?: number;
	soundEnabled?: boolean;
	soundStyle?: SoundStyle;
	soundVolume?: number;
};
type EventKey = StreamDeckKeyAction<EventSettings>;
type EventInstance = { action: EventKey; settings: EventSettings; interval?: NodeJS.Timeout; lastFrame?: string };

const alertOptions = [0, 1, 3, 5, 10];
const hourMilliseconds = 3_600_000;
const soundStyles: SoundStyle[] = ["soft", "classic", "bright"];

export const eventTimeZones: Record<string, { name: string; zone: string }> = {
	eu: { name: "EUROPA", zone: "Europe/Berlin" },
	nae: { name: "NA OST", zone: "America/New_York" },
	naw: { name: "NA WEST", zone: "America/Los_Angeles" },
	la: { name: "SÜDAMERIKA", zone: "America/Sao_Paulo" },
	as: { name: "ASIEN", zone: "Asia/Seoul" },
};

type EventAppearance = { name: string; minute: number; image: string; color: string; soundByDefault: boolean };

function loadIcon(file: string): string {
	return "data:image/png;base64," + readFileSync(join(__dirname, "..", "imgs", "aion2", file)).toString("base64");
}

const shugo: EventAppearance = { name: "SHUGO", minute: 0, image: loadIcon("shugo_festa_icon.png"), color: "#91deee", soundByDefault: true };
const invasion: EventAppearance = { name: "DIMENSIONSÜBERFALL", minute: 30, image: loadIcon("dimensional-invasion.png"), color: "#f4ce85", soundByDefault: false };

function eventTiming(now: Date, event: EventAppearance) {
	const offset = event.minute * 60_000;
	const lastStart = Math.floor((now.getTime() - offset) / hourMilliseconds) * hourMilliseconds + offset;
	const nextStart = lastStart + hourMilliseconds;
	const activeSeconds = Math.max(0, Math.ceil((lastStart + 180_000 - now.getTime()) / 1000));
	const secondsToEvent = Math.ceil((nextStart - now.getTime()) / 1000);
	return { activeSeconds, secondsToEvent, nextStart };
}
const shugoTonePaths: Record<SoundStyle, string> = {
	soft: join(__dirname, "..", "imgs", "aion2", "shugo-alert-soft.wav"),
	classic: join(__dirname, "..", "imgs", "aion2", "shugo-alert-classic.wav"),
	bright: join(__dirname, "..", "imgs", "aion2", "shugo-alert-bright.wav"),
};

function playSignalTone(style: SoundStyle, volume: number): void {
	if (volume <= 0) return;
	let temporaryPath: string | undefined;
	const cleanup = (): void => {
		if (!temporaryPath) return;
		try {
			unlinkSync(temporaryPath);
		} catch {
			// The temp file may already have been removed.
		}
		temporaryPath = undefined;
	};

	try {
		const basePath = shugoTonePaths[style];
		let soundPath = basePath;
		if (volume < 100) {
			const tone = Buffer.from(readFileSync(basePath));
			for (let offset = 44; offset + 1 < tone.length; offset += 2) {
				tone.writeInt16LE(Math.round(tone.readInt16LE(offset) * volume / 100), offset);
			}
			temporaryPath = join(tmpdir(), `aion2-shugo-${process.pid}-${randomUUID()}.wav`);
			writeFileSync(temporaryPath, tone);
			soundPath = temporaryPath;
		}

		if (process.platform === "win32") {
			const escapedPath = soundPath.replace(/'/g, "''");
			const command = `$player = New-Object System.Media.SoundPlayer '${escapedPath}'; $player.PlaySync()`;
			const player = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", command], {
				windowsHide: true,
				stdio: "ignore",
			});
			player.once("error", (error) => {
				cleanup();
				streamDeck.logger.warn(`Signalton konnte nicht abgespielt werden: ${error.message}`);
			});
			player.once("close", (code) => {
				cleanup();
				if (code !== 0) streamDeck.logger.warn(`Signalton-Prozess wurde mit Code ${code} beendet.`);
			});
		} else if (process.platform === "darwin") {
			const player = spawn("/usr/bin/afplay", [soundPath], { stdio: "ignore" });
			player.once("error", (error) => {
				cleanup();
				streamDeck.logger.warn(`Signalton konnte nicht abgespielt werden: ${error.message}`);
			});
			player.once("close", (code) => {
				cleanup();
				if (code !== 0) streamDeck.logger.warn(`Signalton-Prozess wurde mit Code ${code} beendet.`);
			});
		} else {
			cleanup();
		}
	} catch (error) {
		cleanup();
		streamDeck.logger.warn(`Signalton konnte nicht abgespielt werden: ${String(error)}`);
	}
}

function localTime(date: Date, timeZone: string): string {
	return new Intl.DateTimeFormat("de-DE", {
		timeZone,
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
	}).format(date);
}

function timerSvg(event: EventAppearance, regionName: string, now: Date, timeZone: string, alertMinutes: number, soundEnabled: boolean): string {
	const { activeSeconds, secondsToEvent, nextStart } = eventTiming(now, event);
	const active = activeSeconds > 0;
	const countdown = active ? activeSeconds : secondsToEvent;
	const minutes = Math.floor(countdown / 60).toString().padStart(2, "0");
	const seconds = (countdown % 60).toString().padStart(2, "0");
	const criticalWarning = !active && secondsToEvent <= 30 && secondsToEvent > 0;
	const earlyWarning = !active && alertMinutes > 0 && secondsToEvent <= alertMinutes * 60;
	const pulseOn = !criticalWarning || Math.floor(now.getTime() / 500) % 2 === 0;
	const accent = active
		? "#e6c67a"
		: criticalWarning
			? pulseOn ? "#ff705f" : "#f2c96c"
			: earlyWarning ? "#f0bd66" : event.color;

	const status = active ? (event.minute === 0 ? "ANMELDUNG OFFEN" : "BEITRITTSFENSTER")
		: criticalWarning ? "GLEICH START" : earlyWarning ? "BALD START" : "BIS ZUM START";
	const footer = active
		? regionName
		: `${regionName} · ${localTime(new Date(nextStart), timeZone)}`;
	const logoOpacity = criticalWarning && !pulseOn ? 0.15 : 1;
	return keyFace(accent, `
<text x="72" y="18" fill="${accent}" font-size="9" text-anchor="middle">${event.name}</text>
<text x="133" y="18" fill="${soundEnabled ? accent : "#8597ab"}" font-size="10" text-anchor="end">${soundEnabled ? "♪" : "×"}</text>
<text x="72" y="53" fill="${active || earlyWarning || criticalWarning ? accent : "#f5f8ff"}" font-size="35" letter-spacing="-.4" text-anchor="middle">${minutes}:${seconds}</text>
<rect x="45" y="60" width="54" height="54" rx="10" fill="#080e18" stroke="${accent}" stroke-opacity=".68"/>
<image x="47" y="62" width="50" height="50" href="${event.image}" preserveAspectRatio="xMidYMid meet" clip-path="url(#event-art)" opacity="${logoOpacity}"/>
<text x="72" y="126" fill="${accent}" font-size="9.7" text-anchor="middle">${status}</text>
<text x="72" y="138" fill="#bfd0e1" font-size="8.5" text-anchor="middle">${escapeXml(footer)}</text>`,
		'<clipPath id="event-art"><rect x="47" y="62" width="50" height="50" rx="8"/></clipPath>');
}

function update(instance: EventInstance, event: EventAppearance, playedWarnings: Set<string>): void {
	const { action, settings } = instance;
	const region = eventTimeZones[settings.region ?? "eu"] ? settings.region ?? "eu" : "eu";
	const selected = eventTimeZones[region]!;
	const requestedAlert = Number(settings.alertMinutes ?? 5);
	const alertMinutes = alertOptions.includes(requestedAlert) ? requestedAlert : 5;
	const requestedSecondAlert = Number(settings.secondAlertMinutes ?? 1);
	const secondAlertMinutes = alertOptions.includes(requestedSecondAlert) ? requestedSecondAlert : 1;
	const soundEnabled = settings.soundEnabled ?? event.soundByDefault;
	const requestedVolume = Number(settings.soundVolume ?? 40);
	const soundVolume = Number.isFinite(requestedVolume) ? Math.max(0, Math.min(100, requestedVolume)) : 40;
	const requestedStyle = settings.soundStyle ?? "classic";
	const soundStyle = soundStyles.includes(requestedStyle) ? requestedStyle : "classic";
	const now = new Date();
	const { activeSeconds, secondsToEvent, nextStart } = eventTiming(now, event);
	const active = activeSeconds > 0;
	const nextEvent = Math.floor(nextStart / hourMilliseconds);
	for (const playedKey of playedWarnings) {
		if (Number(playedKey.split(":")[0]) < nextEvent - 2) playedWarnings.delete(playedKey);
	}
	if (soundEnabled && soundVolume > 0 && !active && secondsToEvent > 0) {
		const activeThresholds = [...new Set([alertMinutes, secondAlertMinutes])]
			.filter((minutes) => minutes > 0 && secondsToEvent <= minutes * 60)
			.sort((first, second) => first - second);
		const unplayedThresholds = activeThresholds.filter((minutes) => !playedWarnings.has(`${nextEvent}:${minutes}`));
		const nextWarning = unplayedThresholds[0];
		if (nextWarning !== undefined) {
			playedWarnings.add(`${nextEvent}:${nextWarning}`);
			for (const missedWarning of unplayedThresholds.slice(1)) playedWarnings.add(`${nextEvent}:${missedWarning}`);
			playSignalTone(soundStyle, soundVolume);
		}
	}
	const blink = !active && secondsToEvent <= 30 ? Math.floor(now.getTime() / 500) % 2 : 0;
	const frame = [nextStart, activeSeconds, secondsToEvent, blink, region, alertMinutes, soundEnabled, soundVolume].join(":");
	if (instance.lastFrame === frame) return;
	instance.lastFrame = frame;
	const svg = timerSvg(event, selected.name, now, selected.zone, alertMinutes, soundEnabled && soundVolume > 0);
	void action.setImage("data:image/svg+xml," + encodeURIComponent(svg));
}

class EventTimerAction extends SingletonAction<EventSettings> {
	private readonly instances = new Map<string, EventInstance>();
	private readonly playedWarnings = new Set<string>();

	constructor(private readonly event: EventAppearance) {
		super();
	}
	override onWillAppear(ev: WillAppearEvent<EventSettings>): void {
		const action = ev.action as EventKey;
		const settings = ev.payload.settings ?? {};
		const existing = this.instances.get(action.id);
		if (existing?.interval) clearInterval(existing.interval);
		const instance: EventInstance = { action, settings };
		this.instances.set(action.id, instance);
		update(instance, this.event, this.playedWarnings);
		const interval = setInterval(() => {
			const current = this.instances.get(action.id);
			if (current) update(current, this.event, this.playedWarnings);
		}, 500);
		instance.interval = interval;
	}

	override onWillDisappear(ev: WillDisappearEvent<EventSettings>): void {
		const instance = this.instances.get(ev.action.id);
		if (instance?.interval) clearInterval(instance.interval);
		this.instances.delete(ev.action.id);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<EventSettings>): void {
		const action = ev.action as EventKey;
		const settings = ev.payload.settings ?? {};
		let instance = this.instances.get(action.id);
		if (!instance) {
			instance = { action, settings };
			this.instances.set(action.id, instance);
		} else {
			instance.settings = settings;
		}
		update(instance, this.event, this.playedWarnings);
	}
}

@action({ UUID: "com.al4st0r12.aion2stats.shugo" })
export class ShugoTimerAction extends EventTimerAction {
	constructor() { super(shugo); }
}

@action({ UUID: "com.al4st0r12.aion2stats.invasion" })
export class InvasionTimerAction extends EventTimerAction {
	constructor() { super(invasion); }
}
