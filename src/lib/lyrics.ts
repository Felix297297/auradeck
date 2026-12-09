import type { LyricLine } from '../types/music';

const TIME_TAG_REGEX = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export interface ParsedLyrics {
  synced: boolean;
  lines: LyricLine[];
  raw: string;
}

export function parseLyrics(raw?: string): ParsedLyrics | null {
  if (!raw || !raw.trim()) return null;

  const syncedLines: LyricLine[] = [];
  const plainLines: LyricLine[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(TIME_TAG_REGEX)];
    const text = rawLine.replace(TIME_TAG_REGEX, '').trim();
    if (matches.length > 0) {
      for (const m of matches) {
        const mins = parseInt(m[1], 10);
        const secs = parseInt(m[2], 10);
        const fracStr = m[3] ?? '0';
        const frac =
          fracStr.length === 3
            ? parseInt(fracStr, 10) / 1000
            : parseInt(fracStr.padEnd(2, '0'), 10) / 100;
        const time = mins * 60 + secs + frac;
        if (text) {
          syncedLines.push({ time, text });
        }
      }
    } else if (text && !/^\[(ti|ar|al|by|offset|re|ve):/i.test(rawLine.trim())) {
      plainLines.push({ time: -1, text });
    }
  }

  if (syncedLines.length > 0) {
    syncedLines.sort((a, b) => a.time - b.time);
    return { synced: true, lines: syncedLines, raw };
  }

  if (plainLines.length > 0) {
    return { synced: false, lines: plainLines, raw };
  }

  return null;
}

export function getActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= currentTime + 0.15) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

export interface OnlineLyricResult {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  syncedLyrics: string | null;
  plainLyrics: string | null;
}

export async function searchOnlineLyrics(
  title: string,
  artist?: string
): Promise<OnlineLyricResult[]> {
  const cleanTitle = title.replace(/\s*[-–(（]\s*(Cover|cover|ver\.|Ver\.).*$/i, '').trim();
  const query =
    artist && artist !== '未知歌手' ? `${cleanTitle} ${artist}` : cleanTitle;

  const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`搜尋歌詞失敗 (${res.status})`);
  }
  const data = (await res.json()) as OnlineLyricResult[];
  // Prioritize synced lyrics
  return data
    .filter((item) => item.syncedLyrics || item.plainLyrics)
    .sort((a, b) => Number(!!b.syncedLyrics) - Number(!!a.syncedLyrics))
    .slice(0, 12);
}
