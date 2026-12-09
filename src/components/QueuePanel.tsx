import { X, Trash2, ListMusic } from 'lucide-react';
import type { Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { formatTime } from '../lib/format';

interface QueuePanelProps {
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  onSelectIndex: (index: number) => void;
  onRemoveTrack: (trackId: string) => void;
  onClose?: () => void;
  showHeader?: boolean;
}

export function QueuePanel({
  queue,
  queueIndex,
  isPlaying,
  onSelectIndex,
  onRemoveTrack,
  onClose,
  showHeader = true,
}: QueuePanelProps) {
  return (
    <div className="h-full flex flex-col overflow-hidden">
      {showHeader && (
        <div className="px-5 py-4 flex items-center justify-between border-b border-[var(--border-subtle)] shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-base font-semibold text-[var(--text-primary)]">播放順序</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--bg-surface-2)] text-[var(--text-secondary)]">
              {queue.length}
            </span>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>
      )}

      {queue.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-[var(--text-muted)]">
          <ListMusic size={36} strokeWidth={1.5} className="mb-3 opacity-60" />
          <p className="text-sm">播放佇列為空</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {queue.map((track, idx) => {
            const active = idx === queueIndex;
            return (
              <div
                key={`${track.id}-${idx}`}
                onClick={() => onSelectIndex(idx)}
                className={`group flex items-center gap-3 px-3 py-2 rounded-xl transition cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                    : 'hover:bg-[var(--bg-surface-hover)]/80'
                }`}
              >
                <div className="relative">
                  <CoverArt
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-10 h-10 rounded-lg"
                    iconSize={18}
                  />
                  {active && isPlaying && (
                    <div className="absolute inset-0 bg-black/40 rounded-lg flex items-center justify-center">
                      <div className="flex items-end gap-[2px] h-3">
                        <span className="w-[2.5px] h-full bg-white rounded-full eq-bar-1" />
                        <span className="w-[2.5px] h-full bg-white rounded-full eq-bar-2" />
                        <span className="w-[2.5px] h-full bg-white rounded-full eq-bar-3" />
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {track.title}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">
                    {track.artist}
                  </div>
                </div>
                <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {formatTime(track.duration)}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveTrack(track.id);
                  }}
                  title="從佇列移除"
                  className="p-1 rounded-full text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:text-rose-500 transition cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
