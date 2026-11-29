export function escapeXml(value: string): string {
	return value.replace(/[<>&"']/g, (character) => ({
		"<": "&lt;",
		">": "&gt;",
		"&": "&amp;",
		'"': "&quot;",
		"'": "&apos;",
	}[character]!));
}

export function keyLabel(value: string, maxCharacters: number): string {
	const characters = Array.from(value);
	return escapeXml(characters.length > maxCharacters
		? characters.slice(0, maxCharacters - 1).join("") + "…"
		: value);
}

export function keyFace(accent: string, content: string, definitions = ""): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144" font-family="Arial,sans-serif" font-weight="700">
<defs>
  <linearGradient id="face" x2="0%" y2="100%"><stop stop-color="#182638"/><stop offset=".62" stop-color="#111b2b"/><stop offset="1" stop-color="#090f19"/></linearGradient>
  ${definitions}
</defs>
<rect x="1" y="1" width="142" height="142" rx="16" fill="url(#face)" stroke="#405064" stroke-width="2"/>
<path d="M14 2h116" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
${content}
</svg>`;
}
