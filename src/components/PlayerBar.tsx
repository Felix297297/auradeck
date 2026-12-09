import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Volume1,
  MessageSquareQuote,
  ListMusic,
  Repeat,
  Repeat1,
  Shuffle,
  Smartphone,
  Maximize2,
} from 'lucide-react';
import type { PlayMode, Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { formatTime } from '../lib/format';

interface PlayerBarProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playMode: PlayMode;
  rightPanel: 'none' | 'lyrics' | 'queue';
  remoteConnectedCount: number;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onCyclePlayMode: () => void;
  onToggleRightPanel: (panel: 'lyrics' | 'queue') => void;
  onOpenExpanded: () => void;
  onOpenAlbum: (albumKey: string) => void;
  onOpenArtist: (artistName: string) => void;
  onOpenRemote: () => void;
}

const PLAY_MODE_META: Record<PlayMode, { label: string; icon: React.ReactNode }> = {
  sequential: { label: '順序播放', icon: <Repeat size={17} /> },
  shuffle: { label: '隨機播放', icon: <Shuffle size={17} /> },
  'repeat-one': { label: '單曲循環', icon: <Repeat1 size={17} /> },
};

export function PlayerBar({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  playMode,
  rightPanel,
  remoteConnectedCount,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onCyclePlayMode,
  onToggleRightPanel,
  onOpenExpanded,
  onOpenAlbum,
  onOpenArtist,
  onOpenRemote,
}: PlayerBarProps) {
  const effectiveVol = isMuted ? 0 : volume;
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const modeInfo = PLAY_MODE_META[playMode];

  return (
    <footer className="h-[84px] shrink-0 bg-[var(--bg-player)] border-t border-[var(--border-subtle)] px-4 sm:px-5 flex items-center justify-between gap-4 select-none z-30">
      {/* Left: Album Cover (click -> expand), Title, Album (click -> album), Artist (click -> artist) */}
      <div className="flex items-center gap-3.5 w-[28%] min-w-[180px] max-w-[320px]">
        {track ? (
          <>
            <button
              onClick={onOpenExpanded}
              title="展開全螢幕播放器"
              className="group relative rounded-xl overflow-hidden shrink-0 cursor-pointer shadow-sm"
            >
              <CoverArt
                src={track.coverUrl}
                alt={track.title}
                className="w-13 h-13 rounded-xl"
                iconSize={22}
              />
              <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                <Maximize2 size={16} />
              </div>
            </button>

            <div className="min-w-0 flex-1">
              <button
                onClick={onOpenExpanded}
                className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] truncate block w-full text-left cursor-pointer"
                title={track.title}
              >
                {track.title}
              </button>
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] truncate mt-0.5">
                <button
                  onClick={() => onOpenArtist(track.artist)}
                  className="hover:text-[var(--accent)] hover:underline truncate cursor-pointer"
                  title={`前往歌手：${track.artist}`}
                >
                  {track.artist}
                </button>
                <span className="opacity-50 shrink-0">·</span>
                <button
                  onClick={() =>
                    onOpenAlbum(`${track.album}|||${track.albumArtist || track.artist}`)
                  }
                  className="hover:text-[var(--accent)] hover:underline truncate cursor-pointer"
                  title={`前往專輯：${track.album}`}
                >
                  {track.album}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3 text-[var(--text-muted)]">
            <CoverArt alt="未播放" className="w-13 h-13 rounded-xl opacity-60" iconSize={20} />
            <div className="text-xs">選擇歌曲開始播放</div>
          </div>
        )}
      </div>

      {/* Center: Playback Controls + Progress Bar */}
      <div className="flex-1 max-w-[540px] flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-4">
          <button
            onClick={onPrev}
            disabled={!track}
            title="上一首"
            className="p-1.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-35 transition cursor-pointer"
          >
            <SkipBack size={18} fill="currentColor" />
          </button>

          <button
            onClick={onTogglePlay}
            disabled={!track}
            title={isPlaying ? '暫停' : '播放'}
            className="w-10 h-10 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center shadow-sm disabled:opacity-40 transition active:scale-95 cursor-pointer"
          >
            {isPlaying ? (
              <Pause size={18} fill="currentColor" />
            ) : (
              <Play size={18} fill="currentColor" className="ml-0.5" />
            )}
          </button>

          <button
            onClick={onNext}
            disabled={!track}
            title="下一首"
            className="p-1.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-35 transition cursor-pointer"
          >
            <SkipForward size={18} fill="currentColor" />
          </button>
        </div>

        {/* Scrubber */}
        <div className="w-full flex items-center gap-2.5">
          <span className="text-[11px] text-[var(--text-secondary)] tabular-nums w-9 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            disabled={!track}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            className="m3-slider flex-1"
            style={{
              background: `linear-gradient(to right, var(--accent) ${progressPct}%, rgba(120,140,185,0.25) ${progressPct}%)`,
              height: '6px',
              borderRadius: '9999px',
            }}
          />
          <span className="text-[11px] text-[var(--text-secondary)] tabular-nums w-9">
            {formatTime(duration)}
          </span>
        </div>
      </div>

      {/* Right: Play Mode, Lyrics, Queue, Mobile Connect, Volume */}
      <div className="flex items-center justify-end gap-1.5 w-[30%] min-w-[210px] max-w-[340px]">
        {/* Play Mode */}
        <button
          onClick={onCyclePlayMode}
          title={`播放模式：${modeInfo.label} (點擊切換)`}
          className={`p-2 rounded-full transition cursor-pointer ${
            playMode !== 'sequential'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          {modeInfo.icon}
        </button>

        {/* Lyrics Panel Toggle */}
        <button
          onClick={() => onToggleRightPanel('lyrics')}
          title="開啟 / 關閉歌詞"
          className={`p-2 rounded-full transition cursor-pointer ${
            rightPanel === 'lyrics'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <MessageSquareQuote size={18} />
        </button>

        {/* Queue Panel Toggle */}
        <button
          onClick={() => onToggleRightPanel('queue')}
          title="播放順序"
          className={`p-2 rounded-full transition cursor-pointer ${
            rightPanel === 'queue'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <ListMusic size={18} />
        </button>

        {/* Mobile Connect */}
        <button
          onClick={onOpenRemote}
          title="手機遙控連線"
          className="p-2 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition relative cursor-pointer hidden sm:flex"
        >
          <Smartphone size={17} />
          {remoteConnectedCount > 0 && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500" />
          )}
        </button>

        {/* Volume */}
        <div className="hidden md:flex items-center gap-2 ml-1 w-28">
          <button
            onClick={onToggleMute}
            title={isMuted ? '取消靜音' : '靜音'}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {effectiveVol === 0 ? (
              <VolumeX size={17} />
            ) : effectiveVol < 0.5 ? (
              <Volume1 size={17} />
            ) : (
              <Volume2 size={17} />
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
              background: `linear-gradient(to right, var(--accent) ${effectiveVol * 100}%, rgba(120,140,185,0.25) ${effectiveVol * 100}%)`,
              height: '6px',
              borderRadius: '9999px',
            }}
          />
        </div>
      </div>
    </footer>
  );
}
