import { useState } from 'react';
import {
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Volume1,
  MessageSquareQuote,
  ListMusic,
  AudioLines,
  Heart,
} from 'lucide-react';
import type { PlayMode, Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { LyricsView } from './LyricsView';
import { QueuePanel } from './QueuePanel';
import { formatQualityBadge, formatTime } from '../lib/format';

interface ExpandedPlayerProps {
  track: Track;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playMode: PlayMode;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onSetPlayMode: (mode: PlayMode) => void;
  onToggleFavorite: (trackId: string) => void;
  onSaveLyrics: (trackId: string, lyrics: string) => Promise<void>;
  onSelectQueueIndex: (index: number) => void;
  onRemoveQueueTrack: (trackId: string) => void;
  onOpenAlbum: (albumKey: string) => void;
  onOpenArtist: (artistName: string) => void;
  onOpenAudioInfo: (track: Track) => void;
}

export function ExpandedPlayer({
  track,
  queue,
  queueIndex,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  playMode,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onSetPlayMode,
  onToggleFavorite,
  onSaveLyrics,
  onSelectQueueIndex,
  onRemoveQueueTrack,
  onOpenAlbum,
  onOpenArtist,
  onOpenAudioInfo,
}: ExpandedPlayerProps) {
  const [rightMode, setRightMode] = useState<'none' | 'lyrics' | 'queue'>('lyrics');

  const toggleRightMode = (mode: 'lyrics' | 'queue') => {
    setRightMode((cur) => (cur === mode ? 'none' : mode));
  };

  const effectiveVol = isMuted ? 0 : volume;
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const [c1, c2, c3] = track.dominantColors ?? ['#647fc4', '#8b73b8', '#446094'];

  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg-app)] flex flex-col overflow-hidden select-none">
      {/* Lush Ambient Blurred Cover Background matching Image 13 */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute -top-1/4 -left-1/4 w-[70vw] h-[70vw] rounded-full blur-[120px] opacity-35 dark:opacity-45 animate-ambient"
          style={{ background: c1 }}
        />
        <div
          className="absolute top-1/4 -right-1/4 w-[65vw] h-[65vw] rounded-full blur-[130px] opacity-30 dark:opacity-40 animate-ambient"
          style={{ background: c2, animationDelay: '-5s' }}
        />
        <div
          className="absolute -bottom-1/3 left-1/4 w-[60vw] h-[60vw] rounded-full blur-[120px] opacity-25 dark:opacity-35"
          style={{ background: c3 }}
        />
        <div className="absolute inset-0 bg-[var(--bg-app)]/55 backdrop-blur-3xl" />
      </div>

      {/* Top Floating Bar: Close on left, Volume pill on right (like Image 13) */}
      <div className="relative z-10 px-6 pt-5 pb-2 flex items-center justify-between">
        <button
          onClick={onClose}
          title="關閉全螢幕播放器"
          className="w-10 h-10 rounded-full bg-[var(--bg-surface)]/75 hover:bg-[var(--bg-surface)] backdrop-blur-md text-[var(--text-primary)] flex items-center justify-center shadow-sm transition cursor-pointer"
        >
          <X size={20} />
        </button>

        {/* Top-Right Volume Pill */}
        <div className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-[var(--bg-surface)]/75 backdrop-blur-md shadow-sm w-52">
          <button
            onClick={onToggleMute}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {effectiveVol === 0 ? (
              <VolumeX size={16} />
            ) : effectiveVol < 0.5 ? (
              <Volume1 size={16} />
            ) : (
              <Volume2 size={16} />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={effectiveVol}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            className="m3-slider flex-1"
            style={{
              background: `linear-gradient(to right, var(--accent) ${effectiveVol * 100}%, rgba(120,140,185,0.28) ${effectiveVol * 100}%)`,
              height: '6px',
              borderRadius: '9999px',
            }}
          />
          <Volume2 size={16} className="text-[var(--text-secondary)] opacity-70" />
        </div>
      </div>

      {/* Main Content: 2-Column when Lyrics/Queue visible, Centered Single Column when hidden */}
      <div
        className={`relative z-10 flex-1 grid gap-8 px-6 sm:px-12 lg:px-16 pb-10 pt-2 min-h-0 overflow-y-auto lg:overflow-hidden transition-all ${
          rightMode === 'none' ? 'grid-cols-1 place-items-center' : 'grid-cols-1 lg:grid-cols-2'
        }`}
      >
        {/* Left Column: Spinning CD Disc + Track Info + Scrubber + Quality Badge + Controls */}
        <div className="flex flex-col items-center justify-center max-w-md w-full mx-auto">
          {/* Spinning CD Disc with Album Cover Printed on It */}
          <div className="relative w-full max-w-[330px] aspect-square mb-7 flex items-center justify-center">
            {/* Soft colored glow behind the CD */}
            <div
              className="absolute inset-4 rounded-full blur-2xl opacity-45 transition-opacity duration-500"
              style={{
                background: `radial-gradient(circle, ${c1}, ${c2})`,
                opacity: isPlaying ? 0.5 : 0.25,
              }}
            />

            {/* Rotating CD Assembly */}
            <div
              className="relative w-full h-full rounded-full p-[10px] shadow-[0_24px_60px_rgba(0,0,0,0.45)] animate-cd-spin"
              style={{
                animationPlayState: isPlaying ? 'running' : 'paused',
                background:
                  'conic-gradient(from 0deg, #1b1f2a 0deg, #3c455c 45deg, #161923 110deg, #4b5670 180deg, #181c26 240deg, #3b445b 310deg, #1b1f2a 360deg)',
              }}
            >
              {/* Subtle outer disc groove ring */}
              <div className="relative w-full h-full rounded-full overflow-hidden ring-2 ring-white/25 shadow-inner">
                {/* Album artwork covering the CD surface */}
                <CoverArt
                  src={track.coverUrl}
                  alt={track.title}
                  className="w-full h-full rounded-full"
                  iconSize={84}
                />

                {/* Iridescent optical CD light reflection overlay */}
                <div
                  className="absolute inset-0 rounded-full pointer-events-none mix-blend-overlay opacity-45"
                  style={{
                    background:
                      'conic-gradient(from 25deg, transparent 0deg, rgba(255,255,255,0.65) 35deg, transparent 70deg, transparent 180deg, rgba(255,255,255,0.55) 215deg, transparent 255deg)',
                  }}
                />

                {/* Subtle concentric disc track rings */}
                <div className="absolute inset-3 rounded-full border border-white/15 pointer-events-none" />
                <div className="absolute inset-8 rounded-full border border-black/10 pointer-events-none" />

                {/* Translucent polycarbonate inner ring */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[26%] h-[26%] rounded-full bg-white/25 backdrop-blur-md border-2 border-white/45 shadow-inner flex items-center justify-center pointer-events-none">
                  {/* Metallic clamping ring */}
                  <div className="w-[62%] h-[62%] rounded-full bg-gradient-to-br from-slate-200/80 via-slate-400/60 to-slate-700/80 border border-white/50 flex items-center justify-center shadow-sm">
                    {/* Center spindle hole */}
                    <div className="w-[54%] h-[54%] rounded-full bg-[var(--bg-app)] border border-black/30 shadow-inner" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Track Title + Favorite */}
          <div className="w-full max-w-[360px] flex items-start justify-between gap-3 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug truncate">
              {track.title}
            </h1>
            <button
              onClick={() => onToggleFavorite(track.id)}
              className={`p-1.5 rounded-full transition cursor-pointer shrink-0 ${
                track.isFavorite ? 'text-rose-500' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="收藏"
            >
              <Heart size={20} fill={track.isFavorite ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Clickable Artist · Clickable Album */}
          <div className="w-full max-w-[360px] flex items-center gap-1.5 text-sm text-[var(--text-secondary)] truncate mb-5">
            <button
              onClick={() => {
                onOpenArtist(track.artist);
                onClose();
              }}
              className="hover:text-[var(--accent)] hover:underline truncate cursor-pointer"
            >
              {track.artist}
            </button>
            <span>·</span>
            <button
              onClick={() => {
                onOpenAlbum(`${track.album}|||${track.albumArtist || track.artist}`);
                onClose();
              }}
              className="hover:text-[var(--accent)] hover:underline truncate cursor-pointer"
            >
              {track.album}
            </button>
          </div>

          {/* Scrubber */}
          <div className="w-full max-w-[360px] mb-2">
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              className="m3-slider w-full"
              style={{
                background: `linear-gradient(to right, var(--accent) ${progressPct}%, rgba(120,140,185,0.28) ${progressPct}%)`,
                height: '6px',
                borderRadius: '9999px',
              }}
            />
          </div>

          {/* Timestamps + Clickable Audio Quality Badge (like Image 13) */}
          <div className="w-full max-w-[360px] flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums mb-6">
            <span>{formatTime(currentTime)}</span>
            <button
              onClick={() => onOpenAudioInfo(track)}
              title="查看詳細音訊資訊"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-surface)]/75 hover:bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--text-primary)] shadow-xs transition cursor-pointer"
            >
              <AudioLines size={12} className="text-[var(--accent)]" />
              {formatQualityBadge(track)}
            </button>
            <span>{formatTime(duration)}</span>
          </div>

          {/* Playback Controls Row matching Image 13 */}
          <div className="w-full max-w-[360px] flex items-center justify-between gap-2">
            <button
              onClick={() => onSetPlayMode(playMode === 'shuffle' ? 'sequential' : 'shuffle')}
              title="隨機播放"
              className={`w-11 h-11 rounded-2xl flex items-center justify-center transition cursor-pointer ${
                playMode === 'shuffle'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/60'
              }`}
            >
              <Shuffle size={19} />
            </button>

            <button
              onClick={onPrev}
              title="上一首"
              className="w-14 h-12 rounded-2xl bg-[var(--accent-soft)]/70 hover:bg-[var(--accent-soft)] text-[var(--text-primary)] flex items-center justify-center transition cursor-pointer"
            >
              <SkipBack size={20} fill="currentColor" />
            </button>

            <button
              onClick={onTogglePlay}
              title={isPlaying ? '暫停' : '播放'}
              className="w-20 h-14 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center shadow-lg transition active:scale-95 cursor-pointer"
            >
              {isPlaying ? (
                <Pause size={24} fill="currentColor" />
              ) : (
                <Play size={24} fill="currentColor" className="ml-0.5" />
              )}
            </button>

            <button
              onClick={onNext}
              title="下一首"
              className="w-14 h-12 rounded-2xl bg-[var(--accent-soft)]/70 hover:bg-[var(--accent-soft)] text-[var(--text-primary)] flex items-center justify-center transition cursor-pointer"
            >
              <SkipForward size={20} fill="currentColor" />
            </button>

            <button
              onClick={() => onSetPlayMode(playMode === 'repeat-one' ? 'sequential' : 'repeat-one')}
              title={playMode === 'repeat-one' ? '單曲循環中' : '切換單曲循環'}
              className={`w-11 h-11 rounded-2xl flex items-center justify-center transition cursor-pointer ${
                playMode === 'repeat-one'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/60'
              }`}
            >
              {playMode === 'repeat-one' ? <Repeat1 size={19} /> : <Repeat size={19} />}
            </button>
          </div>
        </div>

        {/* Right Column: Synced Lyrics or Queue (hidden when rightMode === 'none') */}
        {rightMode !== 'none' && (
          <div className="flex flex-col min-h-[320px] lg:min-h-0 h-full overflow-hidden rounded-3xl">
            {rightMode === 'lyrics' ? (
              <LyricsView
                track={track}
                currentTime={currentTime}
                onSeek={onSeek}
                onSaveLyrics={onSaveLyrics}
                variant="expanded"
              />
            ) : (
              <div className="h-full bg-[var(--bg-surface)]/60 backdrop-blur-md rounded-3xl border border-[var(--border-subtle)] overflow-hidden">
                <QueuePanel
                  queue={queue}
                  queueIndex={queueIndex}
                  isPlaying={isPlaying}
                  onSelectIndex={onSelectQueueIndex}
                  onRemoveTrack={onRemoveQueueTrack}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom-Right Floating Switcher Pill (Lyrics / Queue toggleable on/off) */}
      <div className="fixed bottom-6 right-6 z-20 flex items-center gap-1 p-1.5 rounded-2xl bg-[var(--bg-surface)]/80 backdrop-blur-md shadow-lg border border-[var(--border-subtle)]">
        <button
          onClick={() => toggleRightMode('lyrics')}
          title={rightMode === 'lyrics' ? '隱藏歌詞' : '顯示歌詞'}
          className={`p-2.5 rounded-xl transition cursor-pointer ${
            rightMode === 'lyrics'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <MessageSquareQuote size={18} />
        </button>
        <button
          onClick={() => toggleRightMode('queue')}
          title={rightMode === 'queue' ? '隱藏播放順序' : '顯示播放順序'}
          className={`p-2.5 rounded-xl transition cursor-pointer ${
            rightMode === 'queue'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <ListMusic size={18} />
        </button>
      </div>
    </div>
  );
}
