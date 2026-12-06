import type { LyricLine } from "../types";

const lyricsCache = new Map<string, LyricLine[]>();

export function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const match = raw.match(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/);
    if (!match) continue;
    const min = Number(match[1]);
    const sec = Number(match[2]);
    const ms = match[3] ? Number(match[3].padEnd(3, "0")) : 0;
    const text = match[4].trim();
    if (text) {
      lines.push({
        timeSecs: min * 60 + sec + ms / 1000,
        text,
      });
    }
  }
  return lines.sort((a, b) => a.timeSecs - b.timeSecs);
}

export async function fetchSyncedLyrics(title: string, artist: string): Promise<LyricLine[]> {
  if (!title.trim()) return [];
  const key = `${title.toLowerCase()}::${artist.toLowerCase()}`;
  if (lyricsCache.has(key)) return lyricsCache.get(key)!;

  try {
    const params = new URLSearchParams({
      track_name: title,
      artist_name: artist,
    });
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
    if (!res.ok) {
      lyricsCache.set(key, []);
      return [];
    }
    const data = await res.json();
    let parsed: LyricLine[] = [];
    if (typeof data?.syncedLyrics === "string" && data.syncedLyrics.trim()) {
      parsed = parseLrc(data.syncedLyrics);
    } else if (typeof data?.plainLyrics === "string" && data.plainLyrics.trim()) {
      parsed = data.plainLyrics
        .split(/\r?\n/)
        .filter((l: string) => l.trim().length > 0)
        .map((text: string, idx: number) => ({ timeSecs: idx * 4, text: text.trim() }));
    }
    lyricsCache.set(key, parsed);
    return parsed;
  } catch {
    return [];
  }
}
