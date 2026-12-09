import { ArrowLeft, Play, Shuffle, Music, Heart, Info } from 'lucide-react';
import type { AlbumSummary, Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { formatQualityShort, formatTime } from '../lib/format';

interface ArtistDetailViewProps {
  roleLabel: '歌手' | '作曲家';
  name: string;
  coverUrl?: string;
  albums?: AlbumSummary[];
  tracks: Track[];
  currentTrackId?: string;
  isPlaying: boolean;
  onBack: () => void;
  onPlayTracks: (tracks: Track[], startIndex?: number) => void;
  onShufflePlay: (tracks: Track[]) => void;
  onOpenAlbum: (albumKey: string) => void;
  onToggleFavorite: (trackId: string) => void;
  onOpenAudioInfo: (track: Track) => void;
  onTrackContextMenu: (e: React.MouseEvent, track: Track, list: Track[], index: number) => void;
  onAlbumContextMenu?: (e: React.MouseEvent, album: AlbumSummary) => void;
}

export function ArtistDetailView({
  roleLabel,
  name,
  coverUrl,
  albums = [],
  tracks,
  currentTrackId,
  isPlaying,
  onBack,
  onPlayTracks,
  onShufflePlay,
  onOpenAlbum,
  onToggleFavorite,
  onOpenAudioInfo,
  onTrackContextMenu,
  onAlbumContextMenu,
}: ArtistDetailViewProps) {
  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
      <div className="px-6 pt-4 pb-2 flex items-center shrink-0">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>返回</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pb-8 space-y-7">
        {/* Artist Hero */}
        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 pt-2">
          <CoverArt
            src={coverUrl}
            alt={name}
            className="w-36 h-36 rounded-full shadow-lg"
            iconSize={52}
          />
          <div className="text-center sm:text-left">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] mb-1">
              {roleLabel}
            </div>
            <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">{name}</h1>
            <div className="text-xs text-[var(--text-secondary)] mb-4">
              {albums.length > 0 ? `${albums.length} 張專輯 · ` : ''}
              {tracks.length} 首歌曲
            </div>
            <div className="flex items-center justify-center sm:justify-start gap-2.5">
              <button
                onClick={() => onPlayTracks(tracks, 0)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition cursor-pointer"
              >
                <Play size={16} fill="currentColor" />
                播放全部
              </button>
              <button
                onClick={() => onShufflePlay(tracks)}
                className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-text)] flex items-center justify-center hover:opacity-90 transition cursor-pointer"
                title="隨機播放"
              >
                <Shuffle size={17} />
              </button>
            </div>
          </div>
        </div>

        {/* Albums Grid */}
        {albums.length > 0 && (
          <section>
            <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">專輯</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {albums.map((album) => (
                <div
                  key={album.key}
                  onClick={() => onOpenAlbum(album.key)}
                  onContextMenu={(e) => onAlbumContextMenu?.(e, album)}
                  className="group cursor-pointer"
                >
                  <div
                    className="relative aspect-square rounded-2xl overflow-hidden bg-[var(--bg-surface)] mb-2 group-hover:scale-[1.02] transition-transform"
                    style={{ boxShadow: 'var(--shadow-card)' }}
                  >
                    <CoverArt src={album.coverUrl} alt={album.name} className="w-full h-full" iconSize={36} />
                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-white/90 dark:bg-black/75 text-[11px] font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                      <Music size={10} />
                      {album.tracks.length}
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {album.name}
                  </div>
                  {album.year && (
                    <div className="text-xs text-[var(--text-secondary)]">{album.year}</div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Songs List */}
        <section>
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">全部歌曲</h2>
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden divide-y divide-[var(--border-subtle)]">
            {tracks.map((track, idx) => {
              const isCurrent = track.id === currentTrackId;
              return (
                <div
                  key={track.id}
                  onClick={() => onPlayTracks(tracks, idx)}
                  onContextMenu={(e) => onTrackContextMenu(e, track, tracks, idx)}
                  className={`group flex items-center gap-3.5 px-4 py-2.5 transition cursor-pointer ${
                    isCurrent
                      ? 'bg-[var(--accent-soft)]/70 text-[var(--accent-soft-text)]'
                      : 'hover:bg-[var(--bg-surface-hover)]/70'
                  }`}
                >
                  <span className="w-6 text-center text-xs text-[var(--text-muted)]">
                    {isCurrent && isPlaying ? '▶' : idx + 1}
                  </span>
                  <CoverArt src={track.coverUrl} alt={track.title} className="w-10 h-10 rounded-lg" iconSize={18} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {track.title}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAlbum(`${track.album}|||${track.albumArtist || track.artist}`);
                      }}
                      className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:underline truncate block cursor-pointer"
                    >
                      {track.album}
                    </button>
                  </div>
                  <span className="text-xs text-[var(--text-secondary)] hidden sm:inline">
                    {formatQualityShort(track)}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)] tabular-nums w-11 text-right">
                    {formatTime(track.duration)}
                  </span>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onToggleFavorite(track.id)}
                      className={`p-1.5 rounded-full cursor-pointer ${
                        track.isFavorite
                          ? 'text-rose-500'
                          : 'text-[var(--text-muted)] opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <Heart size={14} fill={track.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      onClick={() => onOpenAudioInfo(track)}
                      className="p-1.5 rounded-full text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Info size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
