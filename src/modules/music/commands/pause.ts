import type { ChatInputCommandInteraction } from "discord.js";
import { SlashCommandBuilder } from "discord.js";
import { getState, togglePause } from "../player.js";

export const data = new SlashCommandBuilder()
	.setName("pause")
	.setDescription("Pausa ou continua a musica atual");

export async function execute(
	interaction: ChatInputCommandInteraction,
): Promise<void> {
	togglePause();
	const state = getState();
	await interaction.editReply({
		content: state.isPaused ? "Pausado" : "Continuando",
	});
}
