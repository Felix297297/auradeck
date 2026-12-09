export type PlayMode = 'sequential' | 'shuffle' | 'repeat-one';

export type LibraryTab = 'songs' | 'albums' | 'artists' | 'composers';

export type SortOption =
  | 'newest'
  | 'oldest'
  | 'size-desc'
  | 'size-asc'
  | 'title-asc'
  | 'title-desc'
  | 'artist-asc'
  | 'artist-desc'
  | 'album-asc'
  | 'album-desc'
  | 'year-desc'
  | 'year-asc'
  | 'genre-asc'
  | 'genre-desc';

export type QualityFilter = 'all' | 'hires' | 'cd' | 'lossy';

export type MetadataFilter =
  | 'all'
  | 'complete'
  | 'missing-any'
  | 'missing-year'
  | 'missing-genre'
  | 'missing-composer'
  | 'missing-lyrics'
  | 'missing-cover';

export interface FilterState {
  quality: QualityFilter;
  format: string; // 'all' | 'FLAC' | 'MP3' | ...
  metadata: MetadataFilter;
}

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  composer: string;
  year?: number;
  genre: string;
  trackNo?: number;
  discNo?: number;
  duration: number; // seconds
  fileSize: number; // bytes
  fileName: string;
  format: string; // FLAC, MP3, M4A, WAV, OGG, OPUS, AAC, etc.
  codec: string;
  sampleRate?: number; // Hz e.g. 44100
  bitDepth?: number; // bits e.g. 16, 24
  bitrate?: number; // bps e.g. 1124000
  lossless: boolean;
  addedAt: number; // timestamp
  isFavorite: boolean;
  lyrics?: string; // raw LRC or plain text
  coverUrl?: string; // runtime object URL
  dominantColors?: [string, string, string]; // extracted RGB hex colors
}

export interface StoredTrackRecord extends Omit<Track, 'coverUrl'> {
  audioBlob: Blob;
  coverBlob?: Blob;
}

export interface AlbumSummary {
  key: string;
  name: string;
  artist: string;
  year?: number;
  coverUrl?: string;
  tracks: Track[];
  totalDuration: number;
  maxBitDepth?: number;
  addedAt: number;
  totalSize: number;
  genre: string;
}

export interface ArtistSummary {
  name: string;
  coverUrl?: string;
  albums: AlbumSummary[];
  tracks: Track[];
}

export interface ComposerSummary {
  name: string;
  coverUrl?: string;
  tracks: Track[];
}

export type ActiveView =
  | { type: 'library' }
  | { type: 'album'; albumKey: string }
  | { type: 'artist'; artistName: string }
  | { type: 'composer'; composerName: string };

export interface RemoteTrackSummary {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  format: string;
  bitDepth?: number;
  sampleRate?: number;
  isFavorite: boolean;
  coverDataUrl?: string;
  dominantColors?: [string, string, string];
  lyrics?: string;
}

export interface RemoteQueueItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  coverDataUrl?: string;
}

export interface RemoteLibraryTrack {
  id: string;
  albumKey: string;
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  composer: string;
  duration: number;
  format: string;
  bitDepth?: number;
  isFavorite: boolean;
  trackNo?: number;
  discNo?: number;
}

export interface RemotePlayerState {
  currentTrack: RemoteTrackSummary | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playMode: PlayMode;
  queue: RemoteQueueItem[];
  queueIndex: number;
  library: RemoteLibraryTrack[];
  updatedAt: number;
}

export type RemoteCommand =
  | { type: 'toggle-play' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'seek'; time: number }
  | { type: 'volume'; volume: number }
  | { type: 'cycle-play-mode' }
  | { type: 'toggle-favorite' }
  | { type: 'play-queue-index'; index: number }
  | { type: 'play-track'; trackId: string; trackIds?: string[] }
  | { type: 'request-covers'; albumKeys: string[] }
  | { type: 'request-state' };
