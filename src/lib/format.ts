export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatRemainingTime(current: number, duration: number): string {
  const rem = Math.max(0, duration - current);
  return `-${formatTime(rem)}`;
}

export function formatTotalMinutes(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  return `${mins} min`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatSampleRate(hz?: number): string {
  if (!hz) return '未知';
  return `${(hz / 1000).toFixed(hz % 1000 === 0 ? 0 : 1)} kHz`;
}

export function formatBitrate(bps?: number): string {
  if (!bps) return '未知';
  const kbps = Math.round(bps / 1000);
  return `${kbps.toLocaleString()} kbps`;
}

export function formatQualityShort(track: {
  lossless: boolean;
  bitDepth?: number;
  format: string;
}): string {
  if (track.bitDepth) return `${track.bitDepth}-bit`;
  if (track.lossless) return track.format;
  return track.format;
}

export function formatQualityBadge(track: {
  format: string;
  bitDepth?: number;
  sampleRate?: number;
  bitrate?: number;
}): string {
  const parts: string[] = [track.format];
  if (track.bitDepth) parts.push(`${track.bitDepth}-bit`);
  if (track.sampleRate) parts.push(formatSampleRate(track.sampleRate));
  else if (track.bitrate) parts.push(formatBitrate(track.bitrate));
  return parts.join(' · ');
}
