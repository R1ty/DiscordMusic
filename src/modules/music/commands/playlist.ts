import type { ChatInputCommandInteraction } from "discord.js";
import { SlashCommandBuilder } from "discord.js";
import {
	addSongsToPool,
	getState,
	getYtmusic,
	loadPlaylist,
	playIndex,
} from "../player.js";
import {
	fetchPlaylistSongs,
	fetchTrendingPlaylists,
} from "../playlist-fetcher.js";

export const data = new SlashCommandBuilder()
	.setName("playlist")
	.setDescription("Gerencia playlists")
	.addSubcommand((s) =>
		s
			.setName("load")
			.setDescription("Carrega uma playlist")
			.addStringOption((o) =>
				o
					.setName("query")
					.setDescription("Nome ou URL da playlist")
					.setRequired(true),
			),
	)
	.addSubcommand((s) =>
		s.setName("list").setDescription("Lista as musicas na fila de espera"),
	)
	.addSubcommand((s) =>
		s
			.setName("trending")
			.setDescription("Mostra playlists em alta da comunidade"),
	);

export async function execute(
	interaction: ChatInputCommandInteraction,
): Promise<void> {
	const sub = interaction.options.getSubcommand();
	if (sub === "load") {
		const query = interaction.options.getString("query", true);
		const videos = await loadPlaylist(query);
		await interaction.editReply({
			content: `Carregadas ${videos.length} musicas da playlist.`,
		});
	} else if (sub === "list") {
		const state = getState();
		if (state.queue.length === 0) {
			await interaction.editReply({ content: "Fila de espera vazia." });
			return;
		}
		const list = state.queue
			.slice(0, 10)
			.map((s, i) => `${i + 1}. **${s.name}** - ${s.artist?.name || "?"}`)
			.join("\n");
		const extra =
			state.queue.length > 10 ? `\n...e mais ${state.queue.length - 10}` : "";
		await interaction.editReply({
			embeds: [
				{
					color: 0x1db954,
					title: "Fila de Espera",
					description: list + extra,
					footer: { text: `${state.queue.length} musica(s) na fila` },
				},
			],
		});
	} else if (sub === "trending") {
		const ytmusic = getYtmusic();
		if (!ytmusic) {
			await interaction.editReply({ content: "YTMusic não inicializado." });
			return;
		}

		const playlists = await fetchTrendingPlaylists(ytmusic);
		if (playlists.length === 0) {
			await interaction.editReply({
				content: "Nenhuma playlist em alta encontrada.",
			});
			return;
		}

		const pick = playlists[0];
		const videos = await fetchPlaylistSongs(ytmusic, pick.playlistId);

		const songList = videos
			.slice(0, 10)
			.map((v, i) => `${i + 1}. **${v.name}** — ${v.artist?.name || "?"}`)
			.join("\n");

		await interaction.editReply({
			embeds: [
				{
					color: 0x1db954,
					title: `🎶 ${pick.name}`,
					description:
						songList +
						(videos.length > 10 ? `\n...e mais ${videos.length - 10}` : ""),
					footer: { text: `${videos.length} musicas • ${pick.artist}` },
				},
			],
		});

		addSongsToPool(videos as any);
		if (!getState().currentSong) playIndex(0);
	}
}
