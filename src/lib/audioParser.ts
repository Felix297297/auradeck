import { parseBlob } from 'music-metadata';
import type { StoredTrackRecord, Track } from '../types/music';

const AUDIO_EXTENSIONS = new Set([
  'flac',
  'mp3',
  'm4a',
  'mp4',
  'aac',
  'wav',
  'ogg',
  'opus',
  'webm',
  'aiff',
  'aif',
  'alac',
  'wma',
]);

const MIME_BY_EXT: Record<string, string> = {
  flac: 'audio/flac',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/ogg; codecs=opus',
  webm: 'audio/webm',
  aiff: 'audio/aiff',
  aif: 'audio/aiff',
};

export function inferAudioMimeType(fileName: string, fallbackType?: string): string {
  if (fallbackType && fallbackType.startsWith('audio/') && fallbackType !== 'audio/x-flac') {
    return fallbackType;
  }
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXT[ext] || fallbackType || 'audio/mpeg';
}

export function isAudioFile(file: File): boolean {
  if (file.type.startsWith('audio/')) return true;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return AUDIO_EXTENSIONS.has(ext);
}

export function isLyricsFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return ext === 'lrc' || ext === 'txt';
}

function getExtensionFormat(fileName: string): string {
  const ext = fileName.split('.').pop()?.toUpperCase() ?? 'AUDIO';
  if (ext === 'M4A' || ext === 'MP4') return 'M4A / MP4';
  return ext;
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '');
}

async function extractDominantColors(blob: Blob): Promise<[string, string, string]> {
  const fallback: [string, string, string] = ['#3b5998', '#253966', '#16213d'];
  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fallback;
    ctx.drawImage(bitmap, 0, 0, 24, 24);
    bitmap.close();
    const data = ctx.getImageData(0, 0, 24, 24).data;

    const sampleRegion = (x0: number, y0: number, x1: number, y1: number) => {
      let r = 0,
        g = 0,
        b = 0,
        count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * 24 + x) * 4;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
      }
      if (!count) return '#3b5998';
      const hex = (n: number) => Math.round(n / count).toString(16).padStart(2, '0');
      return `#${hex(r)}${hex(g)}${hex(b)}`;
    };

    return [
      sampleRegion(0, 0, 12, 12),
      sampleRegion(12, 0, 24, 14),
      sampleRegion(4, 12, 20, 24),
    ];
  } catch {
    return fallback;
  }
}

async function getAudioDurationFallback(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const d = Number.isFinite(audio.duration) ? audio.duration : 0;
      URL.revokeObjectURL(url);
      resolve(d);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    audio.src = url;
  });
}

export async function parseAudioFile(
  file: File,
  matchingLyrics?: string
): Promise<{ record: StoredTrackRecord; track: Track }> {
  let title = stripExtension(file.name);
  let artist = '未知歌手';
  let album = '未知專輯';
  let albumArtist = '';
  let composer = '';
  let year: number | undefined;
  let genre = '';
  let trackNo: number | undefined;
  let discNo: number | undefined;
  let duration = 0;
  let sampleRate: number | undefined;
  let bitDepth: number | undefined;
  let bitrate: number | undefined;
  let codec = getExtensionFormat(file.name);
  let format = getExtensionFormat(file.name);
  let lossless = ['FLAC', 'WAV', 'AIFF', 'ALAC'].includes(format);
  let lyrics = matchingLyrics;
  let coverBlob: Blob | undefined;
  let dominantColors: [string, string, string] | undefined;

  // Attempt to parse "Artist - Title" from filename as smart fallback
  const dashIdx = title.indexOf(' - ');
  if (dashIdx > 0) {
    const possibleArtist = title.slice(0, dashIdx).trim();
    const possibleTitle = title.slice(dashIdx + 3).trim();
    if (possibleArtist && possibleTitle) {
      artist = possibleArtist;
      title = possibleTitle;
    }
  }

  try {
    const meta = await parseBlob(file, { duration: true });
    const c = meta.common;
    const f = meta.format;

    if (c.title) title = c.title.trim();
    if (c.artist) artist = c.artist.trim();
    else if (c.artists && c.artists.length > 0) artist = c.artists.join(', ');
    if (c.album) album = c.album.trim();
    if (c.albumartist) albumArtist = c.albumartist.trim();
    else albumArtist = artist;
    if (c.composer && c.composer.length > 0) {
      composer = c.composer.join(', ').trim();
    }
    if (c.year) year = c.year;
    if (c.genre && c.genre.length > 0) genre = c.genre[0].trim();
    if (c.track?.no) trackNo = c.track.no;
    if (c.disk?.no) discNo = c.disk.no;

    if (f.duration) duration = f.duration;
    if (f.sampleRate) sampleRate = f.sampleRate;
    if (f.bitsPerSample) bitDepth = f.bitsPerSample;
    if (f.bitrate) bitrate = Math.round(f.bitrate);
    if (f.codec) codec = f.codec;
    if (f.container) {
      const cont = f.container.toUpperCase();
      if (cont.includes('FLAC')) format = 'FLAC';
      else if (cont.includes('MPEG')) format = 'MP3';
      else if (cont.includes('MP4') || cont.includes('M4A')) format = 'M4A / MP4';
      else if (cont.includes('WAVE') || cont.includes('WAV')) format = 'WAV';
      else if (cont.includes('OGG')) format = f.codec?.toUpperCase().includes('OPUS') ? 'OPUS' : 'OGG';
      else if (cont.includes('AIFF')) format = 'AIFF';
    }
    if (typeof f.lossless === 'boolean') lossless = f.lossless;

    // Extract embedded lyrics if present
    if (!lyrics && c.lyrics && c.lyrics.length > 0) {
      const first = c.lyrics[0];
      if (typeof first === 'string') {
        lyrics = first;
      } else if (first && typeof first === 'object') {
        if ('syncText' in first && Array.isArray(first.syncText) && first.syncText.length > 0) {
          lyrics = first.syncText
            .map((line) => {
              const ms = line.timestamp ?? 0;
              const mins = Math.floor(ms / 60000);
              const secs = ((ms % 60000) / 1000).toFixed(2).padStart(5, '0');
              return `[${String(mins).padStart(2, '0')}:${secs}] ${line.text}`;
            })
            .join('\n');
        } else if ('text' in first && typeof first.text === 'string') {
          lyrics = first.text;
        }
      }
    }

    // Extract embedded cover art
    if (c.picture && c.picture.length > 0) {
      const pic = c.picture[0];
      const bytes = new Uint8Array(pic.data);
      coverBlob = new Blob([bytes], { type: pic.format || 'image/jpeg' });
      dominantColors = await extractDominantColors(coverBlob);
    }
  } catch (err) {
    console.warn('Metadata parse fallback for', file.name, err);
  }

  if (!duration) {
    duration = await getAudioDurationFallback(file);
  }

  if (!albumArtist) albumArtist = artist;

  // Store a clean Blob backed by ArrayBuffer with explicit MIME type for reliable IndexedDB playback
  const mimeType = inferAudioMimeType(file.name, file.type);
  const rawBuffer = await file.arrayBuffer();
  const cleanAudioBlob = new Blob([rawBuffer], { type: mimeType });

  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const record: StoredTrackRecord = {
    id,
    title,
    artist,
    album,
    albumArtist,
    composer,
    year,
    genre,
    trackNo,
    discNo,
    duration,
    fileSize: file.size,
    fileName: file.name,
    format,
    codec,
    sampleRate,
    bitDepth,
    bitrate,
    lossless,
    addedAt: Date.now(),
    isFavorite: false,
    lyrics,
    dominantColors,
    audioBlob: cleanAudioBlob,
    coverBlob,
  };

  const { audioBlob: _a, coverBlob: cBlob, ...meta } = record;
  const track: Track = {
    ...meta,
    coverUrl: cBlob ? URL.createObjectURL(cBlob) : undefined,
  };

  return { record, track };
}

export async function blobToCompressedDataUrl(blob: Blob, maxSize = 360): Promise<string> {
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    return '';
  }
}
