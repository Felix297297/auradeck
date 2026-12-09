import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileMusic,
  Search,
  Upload,
  Edit3,
  Loader2,
  Check,
  X,
  Sparkles,
} from 'lucide-react';
import type { Track } from '../types/music';
import {
  getActiveLyricIndex,
  parseLyrics,
  searchOnlineLyrics,
  type OnlineLyricResult,
} from '../lib/lyrics';

interface LyricsViewProps {
  track: Track | null;
  currentTime: number;
  onSeek: (time: number) => void;
  onSaveLyrics: (trackId: string, lyrics: string) => Promise<void>;
  variant?: 'panel' | 'expanded';
}

export function LyricsView({
  track,
  currentTime,
  onSeek,
  onSaveLyrics,
  variant = 'panel',
}: LyricsViewProps) {
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<OnlineLyricResult[] | null>(null);
  const [customQuery, setCustomQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeLineRef = useRef<HTMLButtonElement>(null);

  const parsed = useMemo(() => parseLyrics(track?.lyrics), [track?.lyrics]);
  const activeIndex = useMemo(() => {
    if (!parsed || !parsed.synced) return -1;
    return getActiveLyricIndex(parsed.lines, currentTime);
  }, [parsed, currentTime]);

  // Reset search/edit state when track changes
  useEffect(() => {
    setSearchResults(null);
    setSearchError(null);
    setEditing(false);
    setCustomQuery(track ? `${track.title} ${track.artist !== '未知歌手' ? track.artist : ''}`.trim() : '');
  }, [track?.id]);

  // Auto-scroll active lyric line into center
  useEffect(() => {
    if (activeIndex >= 0 && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIndex]);

  const handleOnlineSearch = async (queryOverride?: string) => {
    if (!track) return;
    setSearching(true);
    setSearchError(null);
    try {
      const results = queryOverride
        ? await searchOnlineLyrics(queryOverride)
        : await searchOnlineLyrics(track.title, track.artist);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError('找不到相符的線上歌詞，可以試試更改關鍵字或匯入 .lrc 檔案。');
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : '線上搜尋歌詞失敗');
    } finally {
      setSearching(false);
    }
  };

  const handleApplyResult = async (res: OnlineLyricResult) => {
    if (!track) return;
    const content = res.syncedLyrics || res.plainLyrics || '';
    if (!content) return;
    await onSaveLyrics(track.id, content);
    setSearchResults(null);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !track) return;
    const text = await file.text();
    await onSaveLyrics(track.id, text);
    e.target.value = '';
  };

  if (!track) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[var(--text-muted)]">
        <FileMusic size={36} strokeWidth={1.5} className="mb-3 opacity-60" />
        <p className="text-sm">尚未播放歌曲</p>
      </div>
    );
  }

  // Manual Edit Mode
  if (editing) {
    return (
      <div className="h-full flex flex-col p-4 gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            編輯歌詞 (支援 [mm:ss.xx] LRC 格式)
          </span>
          <button
            onClick={() => setEditing(false)}
            className="p-1 rounded-full hover:bg-[var(--bg-surface-hover)] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        <textarea
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          placeholder="[00:12.34] 在此貼上歌詞..."
          className="flex-1 w-full rounded-2xl p-3 text-xs leading-relaxed bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent)]"
        />
        <div className="flex justify-end gap-2">
          <button
            onClick={() => setEditing(false)}
            className="px-4 py-1.5 rounded-full text-xs bg-[var(--bg-surface-2)] text-[var(--text-secondary)] cursor-pointer"
          >
            取消
          </button>
          <button
            onClick={async () => {
              await onSaveLyrics(track.id, draftText);
              setEditing(false);
            }}
            className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--accent)] text-white cursor-pointer"
          >
            <Check size={14} />
            儲存歌詞
          </button>
        </div>
      </div>
    );
  }

  // Online Search Results View
  if (searchResults !== null) {
    return (
      <div className="h-full flex flex-col p-4 gap-3 overflow-hidden">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleOnlineSearch(customQuery)}
            placeholder="輸入歌名或歌手..."
            className="flex-1 px-3 py-1.5 rounded-full text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            onClick={() => handleOnlineSearch(customQuery)}
            disabled={searching}
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--accent)] text-white cursor-pointer disabled:opacity-50"
          >
            搜尋
          </button>
          <button
            onClick={() => setSearchResults(null)}
            className="p-1.5 rounded-full hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {searching ? (
          <div className="flex-1 flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
            <Loader2 size={18} className="animate-spin text-[var(--accent)]" />
            正在從 LRCLIB 搜尋歌詞...
          </div>
        ) : searchError ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-4 text-xs text-[var(--text-secondary)]">
            {searchError}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {searchResults.map((res) => (
              <button
                key={res.id}
                onClick={() => handleApplyResult(res)}
                className="w-full text-left p-3 rounded-2xl bg-[var(--bg-surface)]/80 hover:bg-[var(--accent-soft)]/60 border border-[var(--border-subtle)] transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {res.trackName}
                  </span>
                  {res.syncedLyrics && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold">
                      <Sparkles size={10} />
                      動態同步
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">
                  {res.artistName} {res.albumName ? `· ${res.albumName}` : ''}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Empty Lyrics State (matches Images 11 & 13)
  if (!parsed) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-6">
        <FileMusic size={42} strokeWidth={1.4} className="text-[var(--text-secondary)] mb-3 opacity-70" />
        <div className="text-sm font-medium text-[var(--text-secondary)] mb-5">此檔案無歌詞</div>

        <div className="flex flex-col items-center gap-2.5 w-full max-w-[200px]">
          <button
            onClick={() => handleOnlineSearch()}
            disabled={searching}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)] hover:opacity-90 text-xs font-semibold transition cursor-pointer"
          >
            {searching ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
            線上搜尋歌詞
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] text-xs font-medium transition cursor-pointer"
          >
            <Upload size={14} />
            匯入本地 .lrc
          </button>

          <button
            onClick={() => {
              setDraftText(track.lyrics ?? '');
              setEditing(true);
            }}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--accent)] mt-1 cursor-pointer"
          >
            手動貼上歌詞
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".lrc,.txt"
          onChange={handleImportFile}
          className="hidden"
        />
      </div>
    );
  }

  // Lyrics Display
  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Mini toolbar */}
      <div className="px-4 py-2 flex items-center justify-end gap-1.5 shrink-0">
        <button
          onClick={() => handleOnlineSearch()}
          title="重新線上搜尋歌詞"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-[var(--bg-surface-2)]/80 hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] transition cursor-pointer"
        >
          <Search size={12} />
          線上找詞
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          title="匯入 .lrc 歌詞檔"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-[var(--bg-surface-2)]/80 hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] transition cursor-pointer"
        >
          <Upload size={12} />
          匯入
        </button>
        <button
          onClick={() => {
            setDraftText(track.lyrics ?? '');
            setEditing(true);
          }}
          title="編輯歌詞"
          className="p-1.5 rounded-full bg-[var(--bg-surface-2)]/80 hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] transition cursor-pointer"
        >
          <Edit3 size={12} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".lrc,.txt"
          onChange={handleImportFile}
          className="hidden"
        />
      </div>

      {/* Scrollable Lyrics Lines */}
      <div
        className={`flex-1 overflow-y-auto px-6 py-10 space-y-4 ${
          variant === 'expanded' ? 'text-left' : 'text-center'
        }`}
      >
        {parsed.lines.map((line, idx) => {
          const isActive = parsed.synced && idx === activeIndex;
          return (
            <button
              key={`${idx}-${line.time}`}
              ref={isActive ? activeLineRef : undefined}
              onClick={() => {
                if (parsed.synced && line.time >= 0) {
                  onSeek(line.time);
                }
              }}
              className={`block w-full transition-all duration-300 leading-relaxed ${
                variant === 'expanded' ? 'text-left' : 'text-center'
              } ${parsed.synced ? 'cursor-pointer hover:opacity-100' : 'cursor-default'} ${
                isActive
                  ? variant === 'expanded'
                    ? 'text-2xl sm:text-3xl font-bold text-[var(--text-primary)] scale-[1.01] origin-left'
                    : 'text-base font-bold text-[var(--accent)]'
                  : variant === 'expanded'
                  ? 'text-lg sm:text-xl font-medium text-[var(--text-secondary)] opacity-55 hover:opacity-85'
                  : 'text-sm text-[var(--text-secondary)] opacity-70'
              }`}
            >
              {line.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}
