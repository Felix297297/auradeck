import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

// In-memory cache of transcoded lossless WAV blobs by trackId
const transcodedCache = new Map<string, Blob>();

// Serial queue so concurrent transcodes don't collide on FFmpeg FS
let transcodeChain: Promise<unknown> = Promise.resolve();

const CORE_CDN_BASES = [
  'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm',
  'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm',
];

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance) return ffmpegInstance;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const ffmpeg = new FFmpeg();
    let lastError: unknown;

    for (const base of CORE_CDN_BASES) {
      try {
        const coreURL = await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript');
        const wasmURL = await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm');
        await ffmpeg.load({ coreURL, wasmURL });
        ffmpegInstance = ffmpeg;
        return ffmpeg;
      } catch (err) {
        lastError = err;
      }
    }

    loadPromise = null;
    throw lastError ?? new Error('無法載入音訊解碼引擎');
  })();

  return loadPromise;
}

export function needsTranscoding(track: { format: string; codec: string; fileName: string }): boolean {
  const codecUpper = (track.codec || '').toUpperCase();
  const formatUpper = (track.format || '').toUpperCase();
  const ext = track.fileName.split('.').pop()?.toLowerCase() ?? '';

  if (codecUpper.includes('ALAC') || formatUpper === 'ALAC') return true;
  if (['ape', 'wma', 'wv', 'dsf', 'dff', 'ac3', 'eac3', 'mpc'].includes(ext)) return true;
  return false;
}

export function getCachedTranscodedBlob(trackId: string): Blob | undefined {
  return transcodedCache.get(trackId);
}

/**
 * Losslessly decodes unsupported audio codecs (e.g. ALAC .m4a, APE, WMA) into standard PCM WAV
 * so Chromium / Electron / mobile browsers can play them seamlessly.
 */
export function transcodeToPlayableWav(
  trackId: string,
  sourceBlob: Blob,
  fileName: string
): Promise<Blob> {
  const existing = transcodedCache.get(trackId);
  if (existing) return Promise.resolve(existing);

  const task = transcodeChain.then(async () => {
    const again = transcodedCache.get(trackId);
    if (again) return again;

    const ffmpeg = await getFFmpeg();
    const ext = fileName.split('.').pop()?.toLowerCase() || 'm4a';
    const inputName = `in_${trackId}.${ext}`;
    const outputName = `out_${trackId}.wav`;

    try {
      await ffmpeg.writeFile(inputName, await fetchFile(sourceBlob));
      await ffmpeg.exec(['-i', inputName, '-vn', '-c:a', 'pcm_s16le', outputName]);
      const data = await ffmpeg.readFile(outputName);
      const bytes = data instanceof Uint8Array ? new Uint8Array(data) : new TextEncoder().encode(String(data));
      const wavBlob = new Blob([bytes], { type: 'audio/wav' });
      transcodedCache.set(trackId, wavBlob);
      return wavBlob;
    } finally {
      ffmpeg.deleteFile(inputName).catch(() => {});
      ffmpeg.deleteFile(outputName).catch(() => {});
    }
  });

  transcodeChain = task.catch(() => {});
  return task;
}
