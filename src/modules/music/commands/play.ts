import type { ChatInputCommandInteraction } from "discord.js";
import { SlashCommandBuilder } from "discord.js";
import { playQuery } from "../player.js";

export const data = new SlashCommandBuilder()
	.setName("play")
	.setDescription("Toca uma musica imediatamente")
	.addStringOption((o) =>
		o.setName("query").setDescription("Nome, estilo ou URL").setRequired(true),
	);

export async function execute(
	interaction: ChatInputCommandInteraction,
): Promise<void> {
	const query = interaction.options.getString("query", true);
	await playQuery(query);
	await interaction.editReply({
		content: `Procurando e tocando: **${query}**`,
	});
}
