import streamDeck, {
	action,
	type DidReceiveSettingsEvent,
	type KeyAction as StreamDeckKeyAction,
	type KeyDownEvent,
	type PropertyInspectorDidAppearEvent,
	type SendToPluginEvent,
	type WillAppearEvent,
	type WillDisappearEvent,
	SingletonAction,
} from "@elgato/streamdeck";
import { lookupCharacter, type CharacterStats } from "../aion2-api";
import { getProfileImageDataUri } from "../profile-image-api";
import { failedStatus, idleStatus, onlineStatus, pendingStatus, placeholderSvg, profileImageSvg, statsSvg, type ProfileStatus } from "./character-display";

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
type KeyInstanceState = {
	action: KeyInstance;
	settings: Settings;
	interval?: NodeJS.Timeout;
	debounce?: NodeJS.Timeout;
	lastStats?: CharacterStats;
	lastUpdatedAt?: Date;
	previousStats?: CharacterStats;
	showingProfileImage?: boolean;
	profileImage?: { url: string; dataUri: string };
	imageRequest?: { key: string };
	request?: { key: string };
	status: ProfileStatus;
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

function sendStatus(instance: KeyInstanceState): void {
	if (streamDeck.ui.action?.id !== instance.action.id) return;
	const settings = instance.settings;
	void streamDeck.ui.sendToPropertyInspector({
		event: "profileStatus",
		status: instance.status,
		profile: {
			characterName: settings.characterName?.trim() ?? "",
			region: settings.region || "eu",
			server: settings.server?.trim() ?? "",
			refreshMinutes: Number(settings.refreshMinutes) || 5,
		},
		lastUpdatedAt: instance.lastUpdatedAt?.toISOString() ?? null,
		cached: Boolean(instance.lastStats && instance.status.kind !== "online"),
	}).catch((error) => streamDeck.logger.debug("Status konnte nicht gesendet werden: " + String(error)));
}

function setKeyImage(instance: KeyInstanceState, image: string): void {
	void instance.action.setImage("data:image/svg+xml," + encodeURIComponent(image))
		.catch((error) => streamDeck.logger.debug("Tastenbild konnte nicht gesendet werden: " + String(error)));
}

function renderProfileImage(instance: KeyInstanceState): void {
	const stats = instance.lastStats;
	if (!stats) return;
	const imageUrl = stats.profileImageUrl;
	if (!imageUrl) {
		setKeyImage(instance, profileImageSvg(stats, instance.status, undefined, "KEIN PROFILBILD"));
		return;
	}
	if (instance.profileImage?.url === imageUrl) {
		setKeyImage(instance, profileImageSvg(stats, instance.status, instance.profileImage.dataUri));
		return;
	}
	if (instance.profileImage) instance.profileImage = undefined;

	const key = profileSettingsKey(instance.settings) + ":" + imageUrl;
	if (instance.imageRequest?.key === key) return;
	const request = { key };
	instance.imageRequest = request;
	setKeyImage(instance, profileImageSvg(stats, instance.status, undefined, "PROFILBILD WIRD GELADEN"));
	void getProfileImageDataUri(imageUrl).then((dataUri) => {
		if (instances.get(instance.action.id) !== instance || instance.imageRequest !== request) return;
		instance.profileImage = { url: imageUrl, dataUri };
		if (instance.showingProfileImage) {
			setKeyImage(instance, profileImageSvg(instance.lastStats ?? stats, instance.status, dataUri));
		}
	}).catch((error) => {
		if (instances.get(instance.action.id) === instance && instance.imageRequest === request && instance.showingProfileImage) {
			setKeyImage(instance, profileImageSvg(instance.lastStats ?? stats, instance.status, undefined, "BILD NICHT LADBAR"));
		}
		streamDeck.logger.debug("AION-2-Profilbild konnte nicht geladen werden: " + String(error));
	}).finally(() => {
		if (instance.imageRequest === request) instance.imageRequest = undefined;
	});
}

function renderStatus(instance: KeyInstanceState, status: ProfileStatus): void {
	instance.status = status;
	if (instance.showingProfileImage && instance.lastStats) {
		renderProfileImage(instance);
	} else {
		const image = instance.lastStats
			? statsSvg(instance.lastStats, status, instance.previousStats, instance.lastUpdatedAt)
			: placeholderSvg(status, instance.settings.server?.trim() ?? "");
		setKeyImage(instance, image);
	}
	sendStatus(instance);
}

async function refresh(instance: KeyInstanceState): Promise<void> {
	const key = profileSettingsKey(instance.settings);
	const { characterName, region, server } = instance.settings;
	if (!characterName?.trim()) {
		renderStatus(instance, idleStatus);
		return;
	}
	if (instance.request?.key === key) return;

	const request = { key };
	instance.request = request;
	const isCurrent = () => instances.get(instance.action.id) === instance && instance.request === request;

	renderStatus(instance, pendingStatus);
	try {
		const { stats, fetchedAt } = await lookupCharacter(characterName, server ?? "", region ?? "eu");
		if (!isCurrent()) return;

		if (instance.lastUpdatedAt?.getTime() !== fetchedAt) instance.previousStats = instance.lastStats;
		instance.lastStats = stats;
		instance.lastUpdatedAt = new Date(fetchedAt);
		instance.settings = {
			...instance.settings,
			lastCharacterKey: key,
			lastCombatPower: stats.combatPower,
			lastGearScore: stats.gearScore,
			lastUpdatedAt: instance.lastUpdatedAt.toISOString(),
			lastCharacterStats: stats,
		};
		renderStatus(instance, onlineStatus(stats));
		await instance.action.setSettings(instance.settings)
			.catch((error) => streamDeck.logger.warn("Werteverlauf konnte nicht gespeichert werden: " + String(error)));
	} catch (error) {
		if (!isCurrent()) return;
		renderStatus(instance, failedStatus(error));
		streamDeck.logger.warn("AION 2 profile lookup failed: " + String(error));
	} finally {
		if (instance.request === request) instance.request = undefined;
	}
}

function updateInterval(instance: KeyInstanceState): void {
	if (instance.interval) clearInterval(instance.interval);
	instance.interval = undefined;
	if (!instance.settings.characterName?.trim()) return;
	const interval = Math.max(1, Number(instance.settings.refreshMinutes) || 5) * 60_000;
	instance.interval = setInterval(() => void refresh(instance), interval);
}

function showProfileStatus(actionId: string): void {
	const instance = instances.get(actionId);
	if (instance) sendStatus(instance);
}

@action({ UUID: "com.al4st0r12.aion2stats.character" })
export class CharacterStatsAction extends SingletonAction<Settings> {
	override onWillAppear(ev: WillAppearEvent<Settings>): void {
		const action = ev.action as KeyInstance;
		const settings = ev.payload.settings ?? {};
		const instance: KeyInstanceState = { action, settings, status: idleStatus, ...savedHistory(settings) };
		instances.set(action.id, instance);
		void refresh(instance);
		updateInterval(instance);
	}

	override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		const instance = instances.get(ev.action.id);
		if (instance?.interval) clearInterval(instance.interval);
		if (instance?.debounce) clearTimeout(instance.debounce);
		instances.delete(ev.action.id);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): void {
		const instance = instances.get(ev.action.id);
		if (!instance) return;
		const settings = ev.payload.settings ?? {};
		const profileChanged = profileSettingsKey(instance.settings) !== profileSettingsKey(settings);
		const intervalChanged = Number(instance.settings.refreshMinutes ?? 5) !== Number(settings.refreshMinutes ?? 5);
		instance.settings = settings;

		if (profileChanged) {
			const history = savedHistory(settings);
			instance.lastStats = history.lastStats;
			instance.lastUpdatedAt = history.lastUpdatedAt;
			instance.previousStats = undefined;
			instance.showingProfileImage = false;
			instance.profileImage = undefined;
			instance.imageRequest = undefined;
			instance.request = undefined;
		}
		if (profileChanged || intervalChanged) updateInterval(instance);
		if (!profileChanged) {
			sendStatus(instance);
			return;
		}

		if (instance.debounce) clearTimeout(instance.debounce);
		if (!settings.characterName?.trim()) {
			renderStatus(instance, idleStatus);
			return;
		}
		renderStatus(instance, pendingStatus);
		instance.debounce = setTimeout(() => void refresh(instance), 700);
	}

	override onKeyDown(ev: KeyDownEvent<Settings>): void {
		const instance = instances.get(ev.action.id);
		if (!instance) return;
		if (!instance.lastStats) {
			void refresh(instance);
			return;
		}
		instance.showingProfileImage = !instance.showingProfileImage;
		renderStatus(instance, instance.status);
		void refresh(instance);
	}

	override onPropertyInspectorDidAppear(ev: PropertyInspectorDidAppearEvent<Settings>): void {
		showProfileStatus(ev.action.id);
	}

	override onSendToPlugin(ev: SendToPluginEvent<{ event?: string }, Settings>): void {
		if (ev.payload?.event === "profileStatus") {
			showProfileStatus(ev.action.id);
		}
	}
}
