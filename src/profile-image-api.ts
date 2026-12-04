const CACHE_TTL_MS = 30 * 60_000;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const imageCache = new Map<string, { expiresAt: number; dataUri: string }>();
const inFlight = new Map<string, Promise<string>>();

function isAllowedHost(hostname: string): boolean {
	return hostname === "profileimg.plaync.com" || hostname.endsWith(".playnccdn.com");
}

async function downloadProfileImage(url: string): Promise<string> {
	const response = await fetch(url, {
		headers: { Accept: "image/jpeg,image/png,image/webp", "User-Agent": "AION2StreamDeckStats/1.5.0 (read-only public profile display)" },
		signal: AbortSignal.timeout(15_000),
	});
	if (!response.ok) throw new Error("HTTP " + response.status);

	const finalUrl = new URL(response.url || url);
	if (finalUrl.protocol !== "https:" || !isAllowedHost(finalUrl.hostname)) {
		throw new Error("Der Bildserver ist nicht als AION-2-Profilbildserver zugelassen.");
	}

	const contentType = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
	if (!allowedTypes.has(contentType)) throw new Error("Der Bildserver lieferte kein unterstütztes Bildformat.");

	const contentLength = Number(response.headers.get("content-length"));
	if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
		throw new Error("Das Profilbild ist zu groß.");
	}

	const reader = response.body?.getReader();
	if (!reader) throw new Error("Der Bildserver hat keine Bilddaten geliefert.");
	const chunks: Uint8Array[] = [];
	let totalBytes = 0;
	while (true) {
		const result = await reader.read();
		if (result.done) break;
		totalBytes += result.value.byteLength;
		if (totalBytes > MAX_IMAGE_BYTES) {
			await reader.cancel();
			throw new Error("Das Profilbild ist zu groß.");
		}
		chunks.push(result.value);
	}
	if (totalBytes === 0) throw new Error("Das Profilbild ist leer.");
	return "data:" + contentType + ";base64," + Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("base64");
}

export async function getProfileImageDataUri(rawUrl: string): Promise<string> {
	const url = new URL(rawUrl);
	if (url.protocol !== "https:" || !isAllowedHost(url.hostname)) {
		throw new Error("Die Profilbild-Adresse ist nicht als AION-2-Adresse zugelassen.");
	}
	const key = url.href;
	const cached = imageCache.get(key);
	if (cached && cached.expiresAt > Date.now()) return cached.dataUri;
	const pending = inFlight.get(key);
	if (pending) return pending;

	const request = downloadProfileImage(key)
		.then((dataUri) => {
			imageCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, dataUri });
			if (imageCache.size > 64) imageCache.delete(imageCache.keys().next().value!);
			return dataUri;
		})
		.finally(() => inFlight.delete(key));
	inFlight.set(key, request);
	return request;
}
