import type { ChatInputCommandInteraction } from "discord.js";
import { SlashCommandBuilder } from "discord.js";
import { skip } from "../player.js";

export const data = new SlashCommandBuilder()
	.setName("skip")
	.setDescription("Pula para a proxima musica");

export async function execute(
	interaction: ChatInputCommandInteraction,
): Promise<void> {
	skip();
	await interaction.editReply({ content: "Pulando musica..." });
}
