const EMOJI_IDS = {
	esquerdavazil: "1509628557494845480",
	esquerdacheio: "1509628555984900156",
	meiosvazil: "1509628561013608468",
	meioscheio: "1509628559776551146",
	direitavazil: "1509628554634068038",
	direitacheio: "1509628553266855966",
} as const;

const cache: Partial<Record<keyof typeof EMOJI_IDS, string>> = {};

export async function initEmojis(client: any): Promise<void> {
	if (!client?.application) return;
	if (!client.application) return;
	for (const [name, id] of Object.entries(EMOJI_IDS)) {
		try {
			const emoji = await client.application.emojis.fetch(id);
			cache[name as keyof typeof EMOJI_IDS] = emoji.toString();
		} catch {
			cache[name as keyof typeof EMOJI_IDS] = `:${name}:`;
		}
	}
}

export function getEmoji(name: keyof typeof EMOJI_IDS): string {
	return cache[name] ?? `:${name}:`;
}
