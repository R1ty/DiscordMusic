import type {
	ButtonInteraction,
	ChatInputCommandInteraction,
} from "discord.js";

export interface Song {
	videoId: string;
	name: string;
	artist?: { artistId: string | null; name: string };
	duration: number | null;
	thumbnails?: { url: string; width: number; height: number }[];
	type?: string;
	_type?: string;
	_style?: string;
}

export interface PlayerState {
	currentSong: Song | null;
	currentIndex: number;
	isPaused: boolean;
	currentTime: number;
	queue: Song[];
	pool: Song[];
	historyQueue: Song[];
}

export interface Command {
	name: string;
	description: string;
	execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export interface ButtonHandler {
	customId: string;
	execute: (interaction: ButtonInteraction) => Promise<void>;
}
