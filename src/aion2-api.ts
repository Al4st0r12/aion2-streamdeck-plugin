export type AionRegion = "eu" | "nae" | "naw" | "la" | "as";

export type CharacterStats = {
	name: string;
	region: AionRegion;
	serverName: string;
	className: string;
	level: number;
	combatPower: number;
	gearScore: number;
	profileImageUrl?: string;
};

export type ProfileIssue = "missing-name" | "not-found" | "ambiguous" | "rate-limited" | "connection" | "timeout" | "unavailable" | "incomplete" | "rejected";

export class ProfileLookupError extends Error {
	constructor(readonly issue: ProfileIssue, message: string) {
		super(message);
	}
}

type FetchedProfile = { stats: CharacterStats; fetchedAt: number };

type SearchResult = {
	characterId?: string;
	name?: string;
	serverId?: number | string;
	serverName?: string;
	region?: string;
};

type SearchResponse = {
	list?: SearchResult[];
	pagination?: {
		page?: number | string;
		size?: number | string;
		total?: number | string;
		endPage?: number | string;
	};
};

type ServerListResponse = {
	serverList?: Array<{
		serverId?: number | string;
		serverName?: string;
	}>;
};

type CharacterResponse = {
	profile?: {
		characterName?: string;
		serverName?: string;
		className?: string;
		characterLevel?: number;
		combatPower?: number;
		profileImage?: string;
		serverId?: number | string;
	};
	stat?: {
		statList?: Array<{
			type?: string;
			name?: string;
			value?: number | string;
		}>;
	};
};

const USER_AGENT = "AION2StreamDeckStats/1.5.2 (read-only public profile display)";
const CACHE_TTL_MS = 60_000;
const SERVER_CACHE_TTL_MS = 30 * 60_000;
const responseCache = new Map<string, { expiresAt: number; value: FetchedProfile }>();
const inFlight = new Map<string, Promise<FetchedProfile>>();
const serverListCache = new Map<string, { expiresAt: number; value: Map<string, string> }>();
const serverListInFlight = new Map<string, Promise<Map<string, string>>>();

function stripMarkup(value: string): string {
	return value.replace(/<[^>]*>/g, "").trim();
}

async function getJson<T extends object>(url: URL, profileRequest = false): Promise<T> {
	let response: Response;
	try {
		response = await fetch(url, {
			headers: { Accept: "application/json", "User-Agent": USER_AGENT },
			signal: AbortSignal.timeout(15_000),
		});
	} catch (error) {
		if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
			throw new ProfileLookupError("timeout", "AION 2 hat zu lange nicht geantwortet. Versuche es in Kürze erneut.");
		}
		throw new ProfileLookupError("connection", "Die Verbindung zu AION 2 konnte nicht hergestellt werden. Prüfe deine Internetverbindung und drücke die Taste erneut.");
	}
	if (response.status === 429) {
		throw new ProfileLookupError("rate-limited", "AION 2 erhält gerade zu viele Anfragen. Warte etwas oder stelle ein längeres Abfrageintervall ein.");
	}
	if (response.status === 404 && profileRequest) {
		throw new ProfileLookupError("not-found", "Das gewählte Profil ist nicht mehr abrufbar. Prüfe Name, Region, Server und ob das Profil öffentlich ist.");
	}
	if (response.status === 404 || response.status >= 500) {
		throw new ProfileLookupError("unavailable", "Der Profildienst von AION 2 antwortet mit HTTP " + response.status + ". Versuche es später erneut.");
	}
	if (!response.ok) {
		throw new ProfileLookupError("rejected", "AION 2 hat die Anfrage abgelehnt (HTTP " + response.status + "). Prüfe Region und Server.");
	}
	try {
		const payload: unknown = await response.json();
		if (payload !== null && typeof payload === "object" && !Array.isArray(payload)) return payload as T;
	} catch (error) {
		if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
			throw new ProfileLookupError("timeout", "Die Antwort von AION 2 konnte nicht rechtzeitig geladen werden. Versuche es in Kürze erneut.");
		}
	}
	throw new ProfileLookupError("unavailable", "Der Profildienst von AION 2 hat eine ungültige Antwort gesendet. Versuche es später erneut.");
}

function normalizeRegion(region: string): AionRegion {
	const valid: AionRegion[] = ["eu", "nae", "naw", "la", "as"];
	return valid.includes(region as AionRegion) ? (region as AionRegion) : "eu";
}

function publicProfileImageUrl(value?: string): string | undefined {
	if (!value) return undefined;
	try {
		const url = new URL(value);
		if (url.protocol !== "https:" ||
			(url.hostname !== "profileimg.plaync.com" && !url.hostname.endsWith(".playnccdn.com"))) return undefined;
		return url.href;
	} catch {
		return undefined;
	}
}

async function loadServerIds(region: AionRegion): Promise<Map<string, string>> {
	const cached = serverListCache.get(region);
	if (cached && cached.expiresAt > Date.now()) return cached.value;

	const existing = serverListInFlight.get(region);
	if (existing) return existing;

	const url = new URL("https://aion2.plaync.com/en-us/api/gameinfo/servers");
	url.search = new URLSearchParams({ region, lang: "en-US" }).toString();
	const pending = getJson<ServerListResponse>(url)
		.then((response) => {
			if (!Array.isArray(response.serverList)) {
				throw new ProfileLookupError("unavailable", "Die offizielle AION-2-Serverliste konnte nicht gelesen werden.");
			}
			const servers = new Map<string, string>();
			for (const server of response.serverList) {
				const name = typeof server.serverName === "string" ? stripMarkup(server.serverName) : "";
				const id = server.serverId === undefined || server.serverId === null ? "" : String(server.serverId);
				if (name && id) servers.set(name.toLocaleLowerCase(), id);
			}
			serverListCache.set(region, { expiresAt: Date.now() + SERVER_CACHE_TTL_MS, value: servers });
			return servers;
		})
		.finally(() => serverListInFlight.delete(region));
	serverListInFlight.set(region, pending);
	return pending;
}

async function resolveServerId(serverName: string, region: AionRegion): Promise<string | undefined> {
	const cleanServerName = serverName.trim();
	if (!cleanServerName) return undefined;
	try {
		const servers = await loadServerIds(region);
		return servers.get(cleanServerName.toLocaleLowerCase());
	} catch {
		// If server metadata is temporarily unavailable, continue with the paginated character search.
		return undefined;
	}
}

async function searchCharacters(
	characterName: string,
	serverName: string,
	region: AionRegion,
	serverId?: string,
): Promise<SearchResult[]> {
	const exactName = characterName.toLocaleLowerCase();
	const exactServer = serverName.trim().toLocaleLowerCase();
	const results: SearchResult[] = [];
	const baseParams = { keyword: characterName, region, localeInfo: "en-US", size: "100" };
	const firstUrl = new URL("https://api-search.plaync.com/aion2global/search/v2/character");
	const firstParams = new URLSearchParams({ ...baseParams, page: "1" });
	if (serverId) firstParams.set("serverId", serverId);
	firstUrl.search = firstParams.toString();
	const firstResponse = await getJson<SearchResponse>(firstUrl);
	if (firstResponse.list != null && !Array.isArray(firstResponse.list)) {
		throw new ProfileLookupError("unavailable", "Die Charaktersuche von AION 2 hat eine ungültige Antwort gesendet. Versuche es später erneut.");
	}
	results.push(...(firstResponse.list ?? []));

	const isTargetFound = () => results.some((result) =>
		typeof result?.name === "string" &&
		stripMarkup(result.name).toLocaleLowerCase() === exactName &&
		(!exactServer || (typeof result.serverName === "string" && result.serverName.toLocaleLowerCase() === exactServer)));
	const reportedEndPage = Number(firstResponse.pagination?.endPage);
	const endPage = Number.isFinite(reportedEndPage) && reportedEndPage > 0 ? Math.floor(reportedEndPage) : 1;
	const maxPages = Math.min(endPage, 20);
	for (let page = 2; page <= maxPages && !isTargetFound(); page += 1) {
		const pageUrl = new URL("https://api-search.plaync.com/aion2global/search/v2/character");
		const pageParams = new URLSearchParams({ ...baseParams, page: String(page) });
		if (serverId) pageParams.set("serverId", serverId);
		pageUrl.search = pageParams.toString();
		const pageResponse = await getJson<SearchResponse>(pageUrl);
		if (pageResponse.list != null && !Array.isArray(pageResponse.list)) {
			throw new ProfileLookupError("unavailable", "Die Charaktersuche von AION 2 hat eine ungültige Antwort gesendet. Versuche es später erneut.");
		}
		results.push(...(pageResponse.list ?? []));
	}
	return results;
}

async function lookupUncached(characterName: string, server: string, region: AionRegion): Promise<CharacterStats> {
	const serverId = await resolveServerId(server, region);
	let searchResults = await searchCharacters(characterName, server, region, serverId);
	let nameMatches = searchResults.filter((result) => typeof result?.name === "string" &&
		stripMarkup(result.name).toLocaleLowerCase() === characterName.toLocaleLowerCase());
	let exactMatches = nameMatches.filter((result) => {
		if (typeof result.characterId !== "string" || !result.characterId || !result.serverId || typeof result.serverName !== "string" || !result.serverName) return false;
		return !server || result.serverName.toLocaleLowerCase() === server.toLocaleLowerCase();
	});
	if (exactMatches.length === 0 && serverId) {
		// A server-filtered response is authoritative for the target; a global search provides useful alternate-server hints.
		searchResults = await searchCharacters(characterName, "", region);
		nameMatches = searchResults.filter((result) => typeof result?.name === "string" &&
			stripMarkup(result.name).toLocaleLowerCase() === characterName.toLocaleLowerCase());
		exactMatches = nameMatches.filter((result) => {
			if (typeof result.characterId !== "string" || !result.characterId || !result.serverId || typeof result.serverName !== "string" || !result.serverName) return false;
			return !server || result.serverName.toLocaleLowerCase() === server.toLocaleLowerCase();
		});
	}

	if (exactMatches.length === 0) {
		const availableServers = [...new Set(nameMatches.map((match) => match.serverName).filter((name): name is string => typeof name === "string" && name.length > 0))];
		if (server && availableServers.length > 0) {
			throw new ProfileLookupError("not-found", `„${characterName}“ wurde gefunden, aber nicht auf Server „${server}“. Verfügbare Server: ${availableServers.join(", ")}.`);
		}
		throw new ProfileLookupError("not-found", server
			? `Charakter „${characterName}“ wurde auf ${server} (${region.toUpperCase()}) nicht gefunden. Prüfe Schreibweise und Server; das Profil muss öffentlich sein.`
			: `Charakter „${characterName}“ wurde in ${region.toUpperCase()} nicht gefunden. Prüfe Schreibweise und ob das Profil öffentlich ist.`);
	}
	if (exactMatches.length > 1) {
		const servers = [...new Set(exactMatches.map((match) => match.serverName))].join(", ");
		throw new ProfileLookupError("ambiguous", `Der Name „${characterName}“ ist mehrfach vorhanden. Trage den Server ein: ${servers}.`);
	}

	const match = exactMatches[0];
	let characterId: string;
	try {
		characterId = decodeURIComponent(match.characterId!);
	} catch {
		throw new ProfileLookupError("unavailable", "Die Charaktersuche lieferte eine ungültige Profilkennung. Versuche es später erneut.");
	}
	const infoUrl = new URL("https://aion2.plaync.com/api/character/info");
	infoUrl.search = new URLSearchParams({
		region,
		lang: "en-US",
		characterId,
		serverId: String(match.serverId),
	}).toString();
	const character = await getJson<CharacterResponse>(infoUrl, true);
	const profile = character.profile;
	if (!profile || typeof profile.combatPower !== "number" || !Number.isFinite(profile.combatPower)) {
		throw new ProfileLookupError("incomplete", "Im öffentlichen Profil fehlt die Kampfkraft. Versuche es später erneut.");
	}
	const statList = character.stat?.statList;
	const itemLevel = Array.isArray(statList) ? statList.find((stat) => stat?.type === "ItemLevel" ||
		(typeof stat?.name === "string" && stat.name.toLowerCase().includes("item level")))?.value : undefined;
	const gearScore = typeof itemLevel === "string" && itemLevel.trim() ? Number(itemLevel) : itemLevel;
	if (typeof gearScore !== "number" || !Number.isFinite(gearScore)) {
		throw new ProfileLookupError("incomplete", "Im öffentlichen Profil fehlt das Item-Level. Versuche es später erneut.");
	}

	return {
		name: typeof profile.characterName === "string" && profile.characterName.trim() ? profile.characterName : stripMarkup(match.name!),
		region,
		serverName: typeof profile.serverName === "string" && profile.serverName.trim() ? profile.serverName : match.serverName!,
		className: typeof profile.className === "string" && profile.className.trim() ? profile.className : "AION 2",
		level: Number(profile.characterLevel) || 0,
		combatPower: profile.combatPower,
		gearScore,
		profileImageUrl: publicProfileImageUrl(profile.profileImage),
	};
}

export async function lookupCharacter(characterName: string, server: string, rawRegion: string): Promise<FetchedProfile> {
	const cleanName = characterName.trim();
	const cleanServer = server.trim();
	const region = normalizeRegion(rawRegion);
	if (!cleanName) throw new ProfileLookupError("missing-name", "Trage in den Einstellungen einen Charakternamen ein.");

	const key = `${region}:${cleanServer.toLocaleLowerCase()}:${cleanName.toLocaleLowerCase()}`;
	const cached = responseCache.get(key);
	if (cached && cached.expiresAt > Date.now()) return cached.value;

	const existing = inFlight.get(key);
	if (existing) return existing;

	const pending = lookupUncached(cleanName, cleanServer, region)
		.then((stats) => {
			const value = { stats, fetchedAt: Date.now() };
			responseCache.set(key, { expiresAt: value.fetchedAt + CACHE_TTL_MS, value });
			return value;
		})
		.finally(() => inFlight.delete(key));
	inFlight.set(key, pending);
	return pending;
}
