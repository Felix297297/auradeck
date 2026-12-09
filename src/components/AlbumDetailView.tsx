import { ArrowLeft, Play, Shuffle, ListPlus, Heart, Info, AudioLines } from 'lucide-react';
import type { AlbumSummary, Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { formatQualityShort, formatTime, formatTotalMinutes } from '../lib/format';

interface AlbumDetailViewProps {
  album: AlbumSummary;
  currentTrackId?: string;
  isPlaying: boolean;
  onBack: () => void;
  onPlayTracks: (tracks: Track[], startIndex?: number) => void;
  onShufflePlay: (tracks: Track[]) => void;
  onAddToQueue: (tracks: Track[]) => void;
  onOpenArtist: (artistName: string) => void;
  onToggleFavorite: (trackId: string) => void;
  onOpenAudioInfo: (track: Track) => void;
  onTrackContextMenu: (e: React.MouseEvent, track: Track, list: Track[], index: number) => void;
}

export function AlbumDetailView({
  album,
  currentTrackId,
  isPlaying,
  onBack,
  onPlayTracks,
  onShufflePlay,
  onAddToQueue,
  onOpenArtist,
  onToggleFavorite,
  onOpenAudioInfo,
  onTrackContextMenu,
}: AlbumDetailViewProps) {
  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
      {/* Top Bar */}
      <div className="px-6 pt-4 pb-2 flex items-center justify-between shrink-0">
        <button
          onClick={onBack}
          title="返回"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>返回</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-6 pb-8">
        {/* Hero Section matching Image 8 */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6 pt-2 pb-7">
          <div
            className="w-48 h-48 sm:w-52 sm:h-52 rounded-2xl overflow-hidden bg-[var(--bg-surface)] p-1.5 shrink-0"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            <CoverArt
              src={album.coverUrl}
              alt={album.name}
              className="w-full h-full rounded-xl"
              iconSize={64}
            />
          </div>

          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-tight mb-1.5">
              {album.name}
            </h1>
            <button
              onClick={() => onOpenArtist(album.artist)}
              className="text-base font-medium text-[var(--accent)] hover:underline cursor-pointer mb-2 block"
            >
              {album.artist}
            </button>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] mb-5">
              <span>已匯入 {album.tracks.length} 首</span>
              <span>·</span>
              <span>{formatTotalMinutes(album.totalDuration)}</span>
              {album.year && (
                <>
                  <span>·</span>
                  <span>{album.year}</span>
                </>
              )}
              {album.maxBitDepth && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <AudioLines size={13} />
                    {album.maxBitDepth}-bit
                  </span>
                </>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => onPlayTracks(album.tracks, 0)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                <Play size={16} fill="currentColor" />
                播放
              </button>
              <button
                onClick={() => onShufflePlay(album.tracks)}
                title="隨機播放"
                className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-text)] hover:opacity-90 flex items-center justify-center transition cursor-pointer"
              >
                <Shuffle size={17} />
              </button>
              <button
                onClick={() => onAddToQueue(album.tracks)}
                title="加入播放佇列"
                className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-text)] hover:opacity-90 flex items-center justify-center transition cursor-pointer"
              >
                <ListPlus size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* Tracklist Table */}
        <div className="border-t border-[var(--border-subtle)]">
          <div className="grid grid-cols-[44px_1fr_140px_80px_68px_64px] max-sm:grid-cols-[36px_1fr_64px_52px] items-center px-3 py-2.5 text-xs font-medium text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
            <span className="text-center">#</span>
            <span>標題</span>
            <span className="hidden sm:block">歌手</span>
            <span className="text-right">音質</span>
            <span className="text-right">時長</span>
            <span className="hidden sm:block text-right">操作</span>
          </div>

          <div className="py-1 space-y-0.5">
            {album.tracks.map((track, idx) => {
              const isCurrent = track.id === currentTrackId;
              return (
                <div
                  key={track.id}
                  onClick={() => onPlayTracks(album.tracks, idx)}
                  onContextMenu={(e) => onTrackContextMenu(e, track, album.tracks, idx)}
                  className={`group grid grid-cols-[44px_1fr_140px_80px_68px_64px] max-sm:grid-cols-[36px_1fr_64px_52px] items-center px-3 py-3 rounded-xl text-sm transition cursor-pointer ${
                    isCurrent
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)] font-medium'
                      : 'hover:bg-[var(--bg-surface-hover)]/80'
                  }`}
                >
                  <div className="flex items-center justify-center text-xs text-[var(--text-muted)]">
                    {isCurrent && isPlaying ? (
                      <div className="flex items-end gap-[2px] h-3.5">
                        <span className="w-[3px] h-full bg-[var(--accent)] rounded-full eq-bar-1" />
                        <span className="w-[3px] h-full bg-[var(--accent)] rounded-full eq-bar-2" />
                        <span className="w-[3px] h-full bg-[var(--accent)] rounded-full eq-bar-3" />
                      </div>
                    ) : (
                      <span>{track.trackNo ?? idx + 1}</span>
                    )}
                  </div>

                  <div className="truncate pr-3 text-[var(--text-primary)]">{track.title}</div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenArtist(track.artist);
                    }}
                    className="hidden sm:block text-left text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:underline truncate pr-2 cursor-pointer"
                  >
                    {track.artist}
                  </button>

                  <div className="text-right text-xs text-[var(--text-secondary)]">
                    {formatQualityShort(track)}
                  </div>

                  <div className="text-right text-xs text-[var(--text-secondary)] tabular-nums">
                    {formatTime(track.duration)}
                  </div>

                  <div
                    className="hidden sm:flex items-center justify-end gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => onToggleFavorite(track.id)}
                      title="收藏"
                      className={`p-1.5 rounded-full transition cursor-pointer ${
                        track.isFavorite
                          ? 'text-rose-500'
                          : 'text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Heart size={14} fill={track.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      onClick={() => onOpenAudioInfo(track)}
                      title="音訊資訊"
                      className="p-1.5 rounded-full text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:text-[var(--text-primary)] transition cursor-pointer"
                    >
                      <Info size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
