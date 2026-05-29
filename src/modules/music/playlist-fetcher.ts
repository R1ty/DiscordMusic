import type YTMusic from "ytmusic-api";

interface PlaylistInfo {
	playlistId: string;
	name: string;
	artist: string;
	videoCount: number;
}

interface PlaylistSong {
	videoId: string;
	name: string;
	artist?: { name: string };
	duration: number | null;
	thumbnails?: { url: string }[];
}

export async function fetchTrendingPlaylists(ytmusic: YTMusic, max = 5): Promise<PlaylistInfo[]> {
	const sections = await ytmusic.getHomeSections();
	const seen = new Set<string>();
	const result: PlaylistInfo[] = [];

	for (const section of sections) {
		const title = section.title?.toLowerCase() || "";
		const isRelevant =
			title.includes("playlist") ||
			title.includes("comunidade") ||
			title.includes("em alta") ||
			title.includes("trending");

		if (!isRelevant) continue;

		for (const item of section.contents) {
			if (item.type !== "PLAYLIST") continue;
			if (seen.has(item.playlistId)) continue;
		seen.add(item.playlistId);
		result.push({
			playlistId: item.playlistId,
			name: item.name,
			artist: item.artist?.name || "Desconhecido",
			videoCount: 0,
		});
			if (result.length >= max) return result;
		}
	}

	return result;
}

export async function fetchPlaylistSongs(
	ytmusic: YTMusic,
	playlistId: string,
	limit = 50,
): Promise<PlaylistSong[]> {
	const videos = await ytmusic.getPlaylistVideos(playlistId);
	return videos.slice(0, limit).map((v) => ({
		videoId: v.videoId,
		name: v.name,
		artist: v.artist,
		duration: v.duration,
		thumbnails: v.thumbnails,
	}));
}
