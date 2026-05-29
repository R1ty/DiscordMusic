import type { ChatInputCommandInteraction, TextChannel } from "discord.js";
import { PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { buildButtons, buildEmbed } from "../../music/components.js";
import {
	clearNowPlayingMessage,
	getState,
	setNowPlayingMessage,
} from "../../music/player.js";

export const data = new SlashCommandBuilder()
	.setName("cc")
	.setDescription("Apaga todas as mensagens do canal")
	.setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

export async function execute(
	interaction: ChatInputCommandInteraction,
): Promise<void> {
	const ch = interaction.channel as TextChannel | null;
	if (!ch) return;

	try {
		let totalDeleted = 0;

		while (true) {
			const msgs = await ch.messages.fetch({ limit: 100 });

			if (msgs.size === 0) break;

			const deletable = msgs.filter(
				(msg) => Date.now() - msg.createdTimestamp < 14 * 24 * 60 * 60 * 1000,
			);

			if (deletable.size === 0) break;

			const deleted = await ch.bulkDelete(deletable, true);
			totalDeleted += deleted.size;
			console.log(`Apagadas ${deleted.size} mensagens`);

			await new Promise((resolve) => setTimeout(resolve, 1500));

			if (deleted.size < 2) break;
		}

		clearNowPlayingMessage();

		if (ch.id === process.env.TEXT_CHANNEL_ID) {
			const state = getState();

			if (state.currentSong) {
				setNowPlayingMessage(
					await ch.send({
						embeds: [buildEmbed(state)],
						components: buildButtons(state),
					}),
				);
			}
		}

		await interaction.followUp({
			content: `Canal limpo! (${totalDeleted} mensagens apagadas)`,
			ephemeral: true,
		});
	} catch (err) {
		console.error(err);

		await interaction.followUp({
			content: "Erro ao limpar o canal.",
			ephemeral: true,
		});
	}
}
