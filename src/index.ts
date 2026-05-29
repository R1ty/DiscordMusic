import "dotenv/config";
import { Client, GatewayIntentBits, REST, Routes } from "discord.js";
import YTMusic from "ytmusic-api";
import {
	data as ccData,
	execute as ccExecute,
} from "./modules/default/commands/cc.js";
import {
	data as pauseData,
	execute as pauseExecute,
} from "./modules/music/commands/pause.js";
import {
	data as playData,
	execute as playExecute,
} from "./modules/music/commands/play.js";
import {
	data as playlistData,
	execute as playlistExecute,
} from "./modules/music/commands/playlist.js";
import {
	data as queueData,
	execute as queueExecute,
} from "./modules/music/commands/queue.js";
import {
	data as skipData,
	execute as skipExecute,
} from "./modules/music/commands/skip.js";
import { initEmojis } from "./modules/music/emojis.js";
import { handleButton } from "./modules/music/events/button.js";
import {
	connectToVoice,
	getState,
	playIndex,
	refillPool,
	setClient,
	setYtmusic,
} from "./modules/music/player.js";

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const VOICE_CHANNEL_ID = process.env.VOICE_CHANNEL_ID;

if (!TOKEN || !CLIENT_ID || !VOICE_CHANNEL_ID) {
	console.error(
		"Faltam variaveis de ambiente: TOKEN, CLIENT_ID, VOICE_CHANNEL_ID",
	);
	process.exit(1);
}

const client = new Client({
	intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});
const ytmusic = new YTMusic();

setClient(client);
setYtmusic(ytmusic);

const commandList = [
	playData,
	queueData,
	skipData,
	pauseData,
	playlistData,
	ccData,
].map((c) => c.toJSON());

const commandMap = new Map<string, (i: any) => Promise<void>>();
commandMap.set("play", playExecute);
commandMap.set("queue", queueExecute);
commandMap.set("skip", skipExecute);
commandMap.set("pause", pauseExecute);
commandMap.set("playlist", playlistExecute);
commandMap.set("cc", ccExecute);

client.once("clientReady", async () => {
	console.log(`Bot online: ${client.user!.tag}`);

	await ytmusic.initialize();
	await initEmojis(client);

	await refillPool();
	await refillPool();

	const guilds = await client.guilds.fetch();
	const firstGuild = guilds.first();
	if (firstGuild) {
		const rest = new REST({ version: "10" }).setToken(TOKEN);
		try {
			await rest.put(
				Routes.applicationGuildCommands(CLIENT_ID, firstGuild.id),
				{ body: commandList },
			);
			console.log("Slash commands registrados");
		} catch (err) {
			console.error("Erro ao registrar commands:", (err as Error).message);
		}
	}

	try {
		await connectToVoice(VOICE_CHANNEL_ID);
		const channel = await client.channels.fetch(VOICE_CHANNEL_ID);
		if (
			channel?.isVoiceBased() &&
			channel.members.filter((m) => !m.user.bot).size > 0
		) {
			playIndex(0);
		} else {
			console.log("Aguardando usuario entrar no canal...");
		}
	} catch (err) {
		console.error("Erro conexao voice:", err);
	}
});

client.on("interactionCreate", async (interaction) => {
	if (interaction.isChatInputCommand()) {
		await interaction.deferReply({ ephemeral: true });
		try {
			const handler = commandMap.get(interaction.commandName);
			if (handler) await handler(interaction);
		} catch (err) {
			console.error(
				`Erro /${interaction.commandName}:`,
				(err as Error).message,
			);
			await interaction
				.editReply({ content: "Erro ao executar comando." })
				.catch(() => {});
		}
		return;
	}

	if (interaction.isButton()) {
		await handleButton(interaction);
	}
});

client.on("voiceStateUpdate", async () => {
	const state = getState();
	const channel = await client.channels
		.fetch(VOICE_CHANNEL_ID)
		.catch(() => null);
	if (!channel?.isVoiceBased()) return;

	const temHumano = channel.members.filter((m) => !m.user.bot).size > 0;

	if (!temHumano && !state.isPaused && state.currentSong) {
		const { togglePause } = await import("./modules/music/player.js");
		togglePause();
	} else if (temHumano && state.isPaused && state.currentSong) {
		const { togglePause } = await import("./modules/music/player.js");
		togglePause();
	}

	const botNoCanal = channel.members.has(client.user!.id);
	if (temHumano && !botNoCanal) {
		console.log("Bot fora do canal, reconectando...");
		try {
			await connectToVoice(VOICE_CHANNEL_ID);
			if (!state.currentSong) playIndex(0);
		} catch (err) {
			console.error("Erro ao reconectar:", err);
		}
	}
});

client.login(TOKEN);
