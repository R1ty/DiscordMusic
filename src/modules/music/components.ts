import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import type { PlayerState } from "../../types/index.js";
import { getEmoji } from "./emojis.js";

export function formatTime(seconds: number | null | undefined): string {
	if (!seconds || seconds < 0) return "0:00";
	const m = Math.floor(seconds / 60);
	const s = Math.floor(seconds % 60);
	return `${m}:${s.toString().padStart(2, "0")}`;
}

function buildProgressBar(current: number, total: number): string {
	const LEN = 10;
	let filled = 0;
	if (total && total > 0) {
		filled = Math.round((current / total) * LEN);
	}

	const LEFT_EMPTY = getEmoji("esquerdavazil");
	const LEFT_FULL = getEmoji("esquerdacheio");
	const MID_EMPTY = getEmoji("meiosvazil");
	const MID_FULL = getEmoji("meioscheio");
	const RIGHT_EMPTY = getEmoji("direitavazil");
	const RIGHT_FULL = getEmoji("direitacheio");

	const left = filled > 0 ? LEFT_FULL : LEFT_EMPTY;
	const mids = Array.from({ length: LEN }, (_, i) =>
		i < filled ? MID_FULL : MID_EMPTY,
	).join("");
	const right = filled >= LEN ? RIGHT_FULL : RIGHT_EMPTY;

	return left + mids + right;
}

export function buildEmbed(state: PlayerState): Record<string, unknown> {
	const { currentSong, isPaused, currentTime, queue, pool, historyQueue } =
		state;
	if (!currentSong) return { color: 0x2b2d31, title: "Carregando..." };

	const url = `https://www.youtube.com/watch?v=${currentSong.videoId}`;
	const thumb =
		currentSong.thumbnails?.[0]?.url ||
		`https://img.youtube.com/vi/${currentSong.videoId}/mqdefault.jpg`;
	const duration = currentSong.duration;
	const artistName = currentSong.artist?.name || "Desconhecido";
	const hasDuration = !!duration && duration > 0;
	const progressBar = buildProgressBar(currentTime, duration ?? 0);
	const timeStr = hasDuration
		? `${formatTime(currentTime)} / ${formatTime(duration)}`
		: `${formatTime(currentTime)}`;

	const fields: { name: string; value: string; inline: boolean }[] = [
		{ name: "Artista", value: artistName, inline: true },
		{
			name: "Duração",
			value: hasDuration ? formatTime(duration) : "? : ??",
			inline: true,
		},
		{ name: "Progresso", value: `${progressBar} ${timeStr}`, inline: false },
	];

	if (queue.length > 0) {
		const nextSongs = queue
			.slice(0, 5)
			.map((s, i) => `${i + 1}. **${s.name}** — ${s.artist?.name || "?"}`)
			.join("\n");
		const extra = queue.length > 5 ? `\n...e mais ${queue.length - 5}` : "";
		fields.push({
			name: `📋 Fila manual (${queue.length})`,
			value: nextSongs + extra,
			inline: false,
		});
	}

	fields.push({
		name: "🎶 Pool automático",
		value: `${pool.length} músicas`,
		inline: true,
	});
	fields.push({
		name: "📜 Histórico",
		value: `${historyQueue.length} música(s)`,
		inline: true,
	});

	return {
		color: isPaused ? 0xffa500 : 0x1db954,
		title: isPaused ? "⏸️ Pausado" : "🎵 Tocando agora",
		url,
		description: `**[${currentSong.name}](${url})**`,
		thumbnail: { url: thumb },
		fields,
		footer: { text: `Estilo: ${currentSong._style || "N/A"}` },
	};
}

export function buildButtons(
	state: PlayerState,
): ActionRowBuilder<ButtonBuilder>[] {
	const { isPaused } = state;
	const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
		new ButtonBuilder()
			.setCustomId("prev")
			.setLabel("⏮️ Anterior")
			.setStyle(ButtonStyle.Secondary),
		new ButtonBuilder()
			.setCustomId("seek_back")
			.setLabel("⏪ -10s")
			.setStyle(ButtonStyle.Secondary),
		new ButtonBuilder()
			.setCustomId("toggle_pause")
			.setLabel(isPaused ? "▶️ Continuar" : "⏸️ Pausar")
			.setStyle(isPaused ? ButtonStyle.Success : ButtonStyle.Secondary),
		new ButtonBuilder()
			.setCustomId("seek_fwd")
			.setLabel("+10s ⏩")
			.setStyle(ButtonStyle.Secondary),
		new ButtonBuilder()
			.setCustomId("skip")
			.setLabel("⏭️ Próxima")
			.setStyle(ButtonStyle.Primary),
	);
	const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
		new ButtonBuilder()
			.setCustomId("shuffle")
			.setLabel("🔀 Aleatoria")
			.setStyle(ButtonStyle.Secondary),
	);
	return [row1, row2];
}
