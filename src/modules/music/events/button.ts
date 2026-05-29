import type { ButtonInteraction, GuildMember } from "discord.js";
import { buildButtons, buildEmbed } from "../components.js";
import {
	getState,
	getVoiceChannelId,
	playIndex,
	playSongNow,
	seek,
	skip,
	togglePause,
} from "../player.js";

export async function handleButton(
	interaction: ButtonInteraction,
): Promise<void> {
	const botChannelId = getVoiceChannelId();
	const userChannelId = (interaction.member as GuildMember)?.voice?.channelId;

	if (botChannelId && userChannelId !== botChannelId) {
		await interaction.reply({
			content:
				"Você precisa estar no mesmo canal de voz que o bot para usar os botões.",
			ephemeral: true,
		});
		return;
	}

	await interaction.deferUpdate();

	switch (interaction.customId) {
		case "toggle_pause":
			togglePause();
			break;
		case "skip":
			skip();
			break;
		case "prev": {
			const state = getState();
			if (state.historyQueue.length === 0) return;
			const prevSong = state.historyQueue.pop();
			if (prevSong) playSongNow(prevSong);
			return;
		}
		case "shuffle": {
			const state = getState();
			if (state.pool.length <= 1) return;
			let randomIndex: number;
			do {
				randomIndex = Math.floor(Math.random() * state.pool.length);
			} while (randomIndex === state.currentIndex && state.pool.length > 1);
			playIndex(randomIndex);
			return;
		}
		case "seek_back":
			await seek(-10);
			break;
		case "seek_fwd":
			await seek(10);
			break;
	}

	const state = getState();
	try {
		const msg = interaction.message;
		if (msg) {
			await msg
				.edit({
					embeds: [buildEmbed(state)],
					components: buildButtons(state),
				})
				.catch(() => {});
		}
	} catch (_) {
		/* ignore */
	}
}
