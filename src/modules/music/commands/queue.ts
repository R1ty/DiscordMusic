import type { ChatInputCommandInteraction } from "discord.js";
import { SlashCommandBuilder } from "discord.js";
import { addToQueue } from "../player.js";

export const data = new SlashCommandBuilder()
	.setName("queue")
	.setDescription("Adiciona uma musica a fila de espera")
	.addStringOption((o) =>
		o.setName("query").setDescription("Nome, estilo ou URL").setRequired(true),
	);

export async function execute(
	interaction: ChatInputCommandInteraction,
): Promise<void> {
	const query = interaction.options.getString("query", true);
	const song = await addToQueue(query);
	if (song) {
		await interaction.editReply({
			content: `Adicionado a fila: **${song.name}**`,
		});
	} else {
		await interaction.editReply({ content: "Nenhum resultado encontrado." });
	}
}
