import { type ChildProcess, spawn } from "node:child_process";
import {
	type AudioPlayer,
	AudioPlayerStatus,
	createAudioPlayer,
	createAudioResource,
	entersState,
	joinVoiceChannel,
	NoSubscriberBehavior,
	StreamType,
	type VoiceConnection,
	VoiceConnectionStatus,
} from "@discordjs/voice";
import type { Client, Message } from "discord.js";
import type YTMusic from "ytmusic-api";
import type { PlayerState, Song } from "../../types/index.js";
import { buildButtons, buildEmbed } from "./components.js";

const MUSIC_STYLES = [
	// FUNK
	"funk carioca 2026",
	"funk melody 2026",
	"funk automotivo 2026",
	"mandelão paulista 2026",
	"baile funk 2026",
	"funk rave 2026",
	"mega funk remix 2026",

	// SERTANEJO
	"sertanejo universitário 2026",
	"sertanejo sofrência 2026",
	"modão sertanejo 2026",
	"sertanejo remix 2026",
	"agronejo 2026",

	// PAGODE
	"pagode romântico 2026",
	"pagode brasileiro 2026",
	"pagode vibe 2026",
	"pagode anos 2000",
	"pagode remix 2026",

	// PISEIRO / PAREDÃO
	"piseiro 2026",
	"forró piseiro 2026",
	"paredão hits 2026",
	"grave de paredão 2026",
	"arrocha 2026",

	// MISTURAS
	"pagode funk 2026",
	"sertanejo funk 2026",
	"trap funk brasileiro 2026",
	"summer hits brasil 2026",
	"músicas virais tiktok brasil 2026",
];

const REFILL_AT = 10;

let client: Client | null = null;
let ytmusic: YTMusic | null = null;
const audioPlayer: AudioPlayer = createAudioPlayer({
	behaviors: { noSubscriber: NoSubscriberBehavior.Play },
});
let voiceConnection: VoiceConnection | null = null;
let nowPlayingMessage: Message | null = null;

const pool: Song[] = [];
const queue: Song[] = [];
const historyQueue: Song[] = [];
let currentSong: Song | null = null;
let currentIndex = 0;
let styleIndex = 0;
let currentTime = 0;
let isPaused = false;
let isSkipping = false;
let isLoading = false;
let timeInterval: ReturnType<typeof setInterval> | null = null;
let activeYtDlp: ChildProcess | null = null;
let activeFfmpeg: ChildProcess | null = null;

audioPlayer.on(AudioPlayerStatus.Idle, () => {
	if (isSkipping) return;
	console.log("Musica terminou, proxima...");
	if (currentSong) historyQueue.push(currentSong);
	playNext();
});

audioPlayer.on(AudioPlayerStatus.Playing, () => {
	isSkipping = false;
});

audioPlayer.on("error", (e) => {
	console.error("Erro player:", e.message);
	if (!isSkipping) playNext();
});

export function setClient(c: Client): void {
	client = c;
}

export function getYtmusic(): YTMusic | null {
	return ytmusic;
}

export function setYtmusic(y: YTMusic): void {
	ytmusic = y;
}

export function getState(): PlayerState {
	return {
		currentSong,
		currentIndex,
		isPaused,
		currentTime,
		queue,
		pool,
		historyQueue,
	};
}

export async function connectToVoice(channelId: string): Promise<void> {
	if (!client) throw new Error("Client not set");
	const channel = await client.channels.fetch(channelId);
	if (!channel?.isVoiceBased()) throw new Error("Canal de voz invalido");

	voiceConnection = joinVoiceChannel({
		channelId: channel.id,
		guildId: channel.guild.id,
		adapterCreator: channel.guild.voiceAdapterCreator,
		selfDeaf: false,
	});

	await entersState(voiceConnection, VoiceConnectionStatus.Ready, 20_000);
	voiceConnection.subscribe(audioPlayer);
	console.log("Voice Ready");
}

export async function refillPool(): Promise<void> {
	if (isLoading || !ytmusic) return;
	isLoading = true;

	const style = MUSIC_STYLES[styleIndex % MUSIC_STYLES.length];
	styleIndex++;
	console.log(`Buscando mais musicas: ${style}`);

	try {
		const results = (await ytmusic.search(style)) as Song[];
		const novos = results
			.filter((s) => s.videoId)
			.filter((s) => !pool.find((p) => p.videoId === s.videoId))
			.slice(0, 20);

		novos.forEach((s) => {
			s._style = style;
		});

		pool.push(...novos);
		console.log(`Pool agora tem ${pool.length} musicas`);
	} catch (err) {
		console.error("Erro ao buscar musicas:", (err as Error).message);
	}

	isLoading = false;
}

function startTimeTracking(startAt = 0): void {
	stopTimeTracking();
	currentTime = startAt;
	timeInterval = setInterval(() => {
		if (!isPaused) {
			currentTime++;
			if (currentTime % 10 === 0) updateMessage();
		}
	}, 1000);
}

function stopTimeTracking(): void {
	if (timeInterval) {
		clearInterval(timeInterval);
		timeInterval = null;
	}
}

function killActiveProcesses(): void {
	for (const proc of [activeYtDlp, activeFfmpeg]) {
		if (!proc) continue;
		try {
			if (proc.stdout) {
				proc.stdout.unpipe();
				proc.stdout.destroy();
			}
			if (proc.stdin) proc.stdin.destroy();
			proc.kill("SIGKILL");
		} catch (_) {
			/* ignore */
		}
	}
	activeYtDlp = null;
	activeFfmpeg = null;
}

async function startPlayback(song: Song): Promise<void> {
	const url = `https://www.youtube.com/watch?v=${song.videoId}`;

	await updateMessage();

	const ytDlp = spawn("yt-dlp", [
		"-f",
		"bestaudio",
		"--no-playlist",
		"--cookies",
		"./cookies.txt",
		"deno",
		"-o",
		"-",
		url,
	]);

	const ffmpeg = spawn("ffmpeg", [
		"-i",
		"pipe:0",
		"-f",
		"s16le",
		"-ar",
		"48000",
		"-ac",
		"2",
		"pipe:1",
	]);

	activeYtDlp = ytDlp;
	activeFfmpeg = ffmpeg;

	ytDlp.stdout?.on("error", () => {});
	ffmpeg.stdin?.on("error", () => {});
	ffmpeg.stdout?.on("error", () => {});

	ytDlp.stdout?.pipe(ffmpeg.stdin!);
	ytDlp.on("close", () => {
		try {
			if (!ffmpeg.stdin?.destroyed) ffmpeg.stdin?.end();
		} catch (_) {
			/* ignore */
		}
	});

	const resource = createAudioResource(ffmpeg.stdout!, {
		inputType: StreamType.Raw,
	});
	audioPlayer.play(resource);

	ffmpeg.stderr?.on("data", (d) => process.stdout.write("ffmpeg: " + d));
	ytDlp.stderr?.on("data", (d) => process.stdout.write("yt-dlp: " + d));
}

export async function playIndex(index: number): Promise<void> {
	stopTimeTracking();

	if (pool.length - index <= REFILL_AT) refillPool();

	if (index >= pool.length) {
		console.log("Pool vazio, aguardando refill...");
		await refillPool();
		if (pool.length === 0) {
			console.log("Pool continua vazio apos refill");
			return;
		}
	}

	currentIndex = index % pool.length;
	currentSong = pool[currentIndex];
	isPaused = false;

	console.log(
		`Tocando [${currentIndex + 1}/${pool.length}]: ${currentSong.name}`,
	);

	if (!currentSong.duration && ytmusic) {
		try {
			const full = await ytmusic.getSong(currentSong.videoId);
			currentSong.duration = full.duration;
		} catch {
			/* keep pool's null duration */
		}
	}

	await startPlayback(currentSong);
	startTimeTracking();
}

function playNext(): void {
	if (queue.length > 0) {
		const next = queue.shift()!;
		const idx = pool.findIndex((s) => s.videoId === next.videoId);
		if (idx !== -1) playIndex(idx);
		else {
			pool.push(next);
			playIndex(pool.length - 1);
		}
	} else {
		playIndex(currentIndex + 1);
	}
}

function extractVideoId(input: string): string | null {
	const patterns = [
		/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
		/^([a-zA-Z0-9_-]{11})$/,
	];
	for (const p of patterns) {
		const match = input.match(p);
		if (match) return match[1];
	}
	return null;
}

function extractPlaylistId(input: string): string | null {
	const match = input.match(/[&?]list=([a-zA-Z0-9_-]+)/);
	return match ? match[1] : null;
}

async function songFromVideoId(videoId: string): Promise<Song> {
	try {
		if (!ytmusic) throw new Error("ytmusic not set");
		const details = (await ytmusic.getSong(videoId)) as Song;
		return {
			videoId,
			name: details.name || "Desconhecido",
			artist: details.artist || { artistId: null, name: "Desconhecido" },
			duration: details.duration,
			thumbnails: details.thumbnails,
		};
	} catch {
		return {
			videoId,
			name: "Desconhecido",
			artist: { artistId: null, name: "Desconhecido" },
			duration: null,
			thumbnails: [],
		};
	}
}

export function playSongNow(song: Song): void {
	isSkipping = true;
	killActiveProcesses();
	audioPlayer.stop(true);

	pool.push(song);
	playIndex(pool.length - 1);
}

export async function playQuery(query: string): Promise<void> {
	if (!ytmusic) return;

	const videoId = extractVideoId(query);
	if (videoId) {
		console.log(`URL detectada, videoId: ${videoId}`);
		const existing = pool.find((s) => s.videoId === videoId);
		if (existing) {
			playSongNow(existing);
			return;
		}
		const song = await songFromVideoId(videoId);
		playSongNow(song);
		return;
	}

	try {
		const results = (await ytmusic.search(query)) as Song[];
		const song = results.find((s) => s.type === "SONG" || s.type === "VIDEO");
		if (!song) {
			console.log(`Nenhum resultado para: ${query}`);
			return;
		}
		playSongNow(song);
	} catch (err) {
		console.error("Erro ao buscar musica:", (err as Error).message);
	}
}

export async function addToQueue(query: string): Promise<Song | null> {
	if (!ytmusic) return null;

	const videoId = extractVideoId(query);
	if (videoId) {
		const existing = pool.find((s) => s.videoId === videoId);
		if (existing) {
			queue.push(existing);
			await updateMessage();
			return existing;
		}
		const song = await songFromVideoId(videoId);
		queue.push(song);
		await updateMessage();
		return song;
	}

	try {
		const results = (await ytmusic.search(query)) as Song[];
		const song = results.find((s) => s.type === "SONG" || s.type === "VIDEO");
		if (!song) return null;
		queue.push(song);
		await updateMessage();
		return song;
	} catch (err) {
		console.error("Erro ao adicionar a fila:", (err as Error).message);
		return null;
	}
}

export function addSongsToPool(songs: Song[]): void {
	pool.push(...songs);
}

export async function loadPlaylist(query: string): Promise<Song[]> {
	if (!ytmusic) return [];

	const playlistId = extractPlaylistId(query);
	if (playlistId) {
		try {
			const videos = (await ytmusic.getPlaylistVideos(playlistId)) as Song[];
			videos.forEach((v) => queue.push(v));
			await updateMessage();
			return videos;
		} catch (err) {
			console.error("Erro ao carregar playlist:", (err as Error).message);
			return [];
		}
	}

	try {
		const playlists = await ytmusic.searchPlaylists(query);
		if (playlists.length === 0) return [];
		const pid = playlists[0].playlistId;
		const videos = (await ytmusic.getPlaylistVideos(pid)) as Song[];
		videos.forEach((v) => queue.push(v));
		await updateMessage();
		return videos;
	} catch (err) {
		console.error("Erro ao buscar playlist:", (err as Error).message);
		return [];
	}
}

export function skip(): void {
	isSkipping = true;
	if (currentSong) historyQueue.push(currentSong);
	killActiveProcesses();
	stopTimeTracking();
	audioPlayer.stop(true);
	playNext();
}

export function togglePause(): void {
	if (isPaused) {
		audioPlayer.unpause();
		isPaused = false;
	} else {
		audioPlayer.pause();
		isPaused = true;
	}
	updateMessage();
}

function formatTimeArg(seconds: number): string {
	const h = Math.floor(seconds / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	const s = Math.floor(seconds % 60);
	if (h > 0)
		return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
	return `${m}:${String(s).padStart(2, "0")}`;
}

export async function seek(seconds: number): Promise<void> {
	if (!currentSong) return;
	const duration = currentSong.duration || 0;
	const rawTime = currentTime + seconds;
	const newTime =
		duration > 0
			? Math.min(Math.max(0, rawTime), duration)
			: Math.max(0, rawTime);

	currentTime = newTime;
	stopTimeTracking();
	await restartPlaybackAt(newTime);
	startTimeTracking(newTime);
}

async function restartPlaybackAt(time: number): Promise<void> {
	if (!currentSong) return;
	isSkipping = true;
	killActiveProcesses();
	audioPlayer.stop(true);

	const url = `https://www.youtube.com/watch?v=${currentSong.videoId}`;

	const ytDlpArgs: string[] = [
		"-f",
		"bestaudio",
		"--no-playlist",
		"--cookies",
		"./cookies.txt",
		"-o",
		"-",
		url,
	];

	const ytDlp = spawn("yt-dlp", ytDlpArgs);

	const ffmpegArgs: string[] = [];
	if (time > 0) {
		ffmpegArgs.push("-ss", formatTimeArg(time));
	}
	ffmpegArgs.push(
		"-i",
		"pipe:0",
		"-f",
		"s16le",
		"-ar",
		"48000",
		"-ac",
		"2",
		"pipe:1",
	);

	const ffmpeg = spawn("ffmpeg", ffmpegArgs);

	activeYtDlp = ytDlp;
	activeFfmpeg = ffmpeg;

	ytDlp.stdout?.on("error", () => {});
	ffmpeg.stdin?.on("error", () => {});
	ffmpeg.stdout?.on("error", () => {});

	ytDlp.stdout?.pipe(ffmpeg.stdin!);
	ytDlp.on("close", () => {
		try {
			if (!ffmpeg.stdin?.destroyed) ffmpeg.stdin?.end();
		} catch (_) {}
	});

	const resource = createAudioResource(ffmpeg.stdout!, {
		inputType: StreamType.Raw,
	});
	audioPlayer.play(resource);

	ffmpeg.stderr?.on("data", (d) => process.stdout.write("ffmpeg-seek: " + d));
	ytDlp.stderr?.on("data", (d) => process.stdout.write("yt-dlp-seek: " + d));
}

export async function updateMessage(): Promise<void> {
	if (!client || !currentSong) return;
	try {
		const channelId = process.env.TEXT_CHANNEL_ID;
		if (!channelId) return;
		const textChannel = (await client.channels.fetch(channelId)) as
			| import("discord.js").TextChannel
			| null;
		if (!textChannel) return;

		const payload = {
			embeds: [buildEmbed(getState())],
			components: buildButtons(getState()),
		};

		if (nowPlayingMessage) {
			await nowPlayingMessage.edit(payload).catch(() => {
				nowPlayingMessage = null;
			});
		}
		if (!nowPlayingMessage) {
			nowPlayingMessage = await textChannel.send(payload);
		}
	} catch (err) {
		console.error("Erro ao atualizar mensagem:", (err as Error).message);
	}
}

export function clearNowPlayingMessage(): void {
	nowPlayingMessage = null;
}

export function setNowPlayingMessage(msg: Message): void {
	nowPlayingMessage = msg;
}

export function getVoiceChannelId(): string | null {
	return voiceConnection?.joinConfig.channelId ?? null;
}
