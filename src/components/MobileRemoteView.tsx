import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Rewind,
  FastForward,
  Star,
  MoreHorizontal,
  Volume1,
  Volume2,
  MessageSquareQuote,
  Radio,
  ListMusic,
  Repeat1,
  Shuffle,
  X,
  Disc3,
  Search,
  ChevronDown,
  ArrowLeft,
  Music,
  SkipForward,
} from 'lucide-react';
import type {
  LibraryTab,
  RemoteCommand,
  RemoteLibraryTrack,
  RemotePlayerState,
} from '../types/music';
import { createRemoteSync, type RemoteSyncHandle } from '../lib/remoteSync';
import { formatRemainingTime, formatTime } from '../lib/format';
import { getActiveLyricIndex, parseLyrics } from '../lib/lyrics';

interface MobileRemoteViewProps {
  roomId: string;
}

type MobileSubView =
  | { type: 'list' }
  | { type: 'album'; name: string; artist: string }
  | { type: 'artist'; name: string }
  | { type: 'composer'; name: string };

export function MobileRemoteView({ roomId }: MobileRemoteViewProps) {
  const [state, setState] = useState<RemotePlayerState | null>(null);
  const [coverMap, setCoverMap] = useState<Record<string, string>>({});
  const [connected, setConnected] = useState(false);
  const [hostConnected, setHostConnected] = useState(false);

  // Batch & deduplicate cover requests as cards scroll into view
  const requestedKeysRef = useRef<Set<string>>(new Set());
  const pendingBatchRef = useRef<Set<string>>(new Set());
  const batchTimerRef = useRef<number | null>(null);

  // Whether the full-screen Apple Music style player (Image 1) is expanded
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [overlay, setOverlay] = useState<'none' | 'lyrics' | 'queue'>('none');

  // Outer library browsing state
  const [activeTab, setActiveTab] = useState<LibraryTab>('songs');
  const [searchQuery, setSearchQuery] = useState('');
  const [subView, setSubView] = useState<MobileSubView>({ type: 'list' });

  const [localTime, setLocalTime] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);

  const syncRef = useRef<RemoteSyncHandle | null>(null);
  const activeLyricRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handle = createRemoteSync({
      roomId,
      role: 'remote',
      onState: (nextState) => {
        setState(nextState);
        if (!isSeeking) {
          setLocalTime(nextState.currentTime);
        }
      },
      onCovers: (incoming) => {
        setCoverMap((prev) => ({ ...prev, ...incoming }));
      },
      onStatusChange: (status) => {
        setConnected(status.connected);
        setHostConnected(status.hostConnected);
      },
    });
    syncRef.current = handle;
    return () => handle.close();
  }, [roomId]);

  useEffect(() => {
    if (!state?.isPlaying || isSeeking) return;
    const timer = window.setInterval(() => {
      setLocalTime((t) => Math.min(state.duration || 0, t + 0.25));
    }, 250);
    return () => window.clearInterval(timer);
  }, [state?.isPlaying, state?.duration, isSeeking]);

  const send = (cmd: RemoteCommand) => {
    syncRef.current?.sendCommand(cmd);
  };

  const requestCover = (albumKey: string) => {
    if (!albumKey || requestedKeysRef.current.has(albumKey)) return;
    requestedKeysRef.current.add(albumKey);
    pendingBatchRef.current.add(albumKey);
    if (batchTimerRef.current === null) {
      batchTimerRef.current = window.setTimeout(() => {
        batchTimerRef.current = null;
        const batch = Array.from(pendingBatchRef.current);
        pendingBatchRef.current.clear();
        // Send in chunks of 16 for snappy progressive loading
        for (let i = 0; i < batch.length; i += 16) {
          syncRef.current?.sendCommand({
            type: 'request-covers',
            albumKeys: batch.slice(i, i + 16),
          });
        }
      }, 60);
    }
  };

  const track = state?.currentTrack ?? null;
  const library = state?.library ?? [];
  const duration = state?.duration ?? 0;
  const progressPct = duration > 0 ? Math.min(100, (localTime / duration) * 100) : 0;
  const volume = state?.isMuted ? 0 : (state?.volume ?? 0.85);
  const [c1, c2] = track?.dominantColors ?? ['#1d3557', '#0f1c30'];

  // Filter library on phone
  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return library;
    return library.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.composer.toLowerCase().includes(q)
    );
  }, [library, searchQuery]);

  const albums = useMemo(() => {
    const map = new Map<
      string,
      { key: string; name: string; artist: string; tracks: RemoteLibraryTrack[] }
    >();
    for (const t of filteredSongs) {
      const artist = t.albumArtist || t.artist;
      const key = t.albumKey || `${t.album}|||${artist}`;
      let entry = map.get(key);
      if (!entry) {
        entry = { key, name: t.album, artist, tracks: [] };
        map.set(key, entry);
      }
      entry.tracks.push(t);
    }
    return Array.from(map.values());
  }, [filteredSongs]);

  const artists = useMemo(() => {
    const map = new Map<string, RemoteLibraryTrack[]>();
    for (const t of filteredSongs) {
      const list = map.get(t.artist) ?? [];
      list.push(t);
      map.set(t.artist, list);
    }
    return Array.from(map.entries()).map(([name, tracks]) => ({
      name,
      coverKey: tracks[0]?.albumKey || `${tracks[0]?.album}|||${tracks[0]?.albumArtist || name}`,
      tracks,
    }));
  }, [filteredSongs]);

  const composers = useMemo(() => {
    const map = new Map<string, RemoteLibraryTrack[]>();
    for (const t of filteredSongs) {
      if (!t.composer) continue;
      const list = map.get(t.composer) ?? [];
      list.push(t);
      map.set(t.composer, list);
    }
    return Array.from(map.entries()).map(([name, tracks]) => ({ name, tracks }));
  }, [filteredSongs]);

  const subViewTracks = useMemo(() => {
    if (subView.type === 'album') {
      return library
        .filter((t) => t.album === subView.name && (t.albumArtist || t.artist) === subView.artist)
        .sort((a, b) => (a.discNo ?? 1) - (b.discNo ?? 1) || (a.trackNo ?? 999) - (b.trackNo ?? 999));
    }
    if (subView.type === 'artist') {
      return library.filter((t) => t.artist === subView.name || t.albumArtist === subView.name);
    }
    if (subView.type === 'composer') {
      return library.filter((t) => t.composer === subView.name);
    }
    return [];
  }, [subView, library]);

  const parsedLyrics = useMemo(() => parseLyrics(track?.lyrics), [track?.lyrics]);
  const activeLyricIndex = useMemo(() => {
    if (!parsedLyrics || !parsedLyrics.synced) return -1;
    return getActiveLyricIndex(parsedLyrics.lines, localTime);
  }, [parsedLyrics, localTime]);

  useEffect(() => {
    if (playerExpanded && overlay === 'lyrics' && activeLyricIndex >= 0 && activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIndex, overlay, playerExpanded]);

  const handlePlayFromList = (list: RemoteLibraryTrack[], clickedId: string) => {
    send({
      type: 'play-track',
      trackId: clickedId,
      trackIds: list.map((t) => t.id),
    });
  };

  return (
    <div className="h-dvh w-full flex flex-col bg-[#0e121b] text-white overflow-hidden select-none relative">
      {/* ==================== OUTER LIBRARY BROWSER ==================== */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* Top Bar */}
        <header className="px-4 pt-4 pb-2 shrink-0 space-y-3 bg-[#131824] border-b border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {subView.type !== 'list' && (
                <button
                  onClick={() => setSubView({ type: 'list' })}
                  className="p-1.5 -ml-1.5 rounded-full hover:bg-white/10 cursor-pointer"
                >
                  <ArrowLeft size={18} />
                </button>
              )}
              <h1 className="text-base font-bold truncate">
                {subView.type === 'list' ? 'AuraDeck 手機遙控' : subView.name}
              </h1>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-white/8 text-white/75">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connected && (hostConnected || state)
                    ? 'bg-emerald-400'
                    : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span>{state ? `${roomId} 已連線` : '連線中...'}</span>
            </div>
          </div>

          {subView.type === 'list' && (
            <>
              {/* Search Bar */}
              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜尋專輯、歌曲、歌手..."
                  className="w-full pl-9 pr-8 py-2 rounded-full bg-white/10 text-sm text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/55 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Category Tabs */}
              <div className="flex items-center gap-5 overflow-x-auto pt-0.5">
                {(
                  [
                    { id: 'songs', label: '歌曲', count: filteredSongs.length },
                    { id: 'albums', label: '專輯', count: albums.length },
                    { id: 'artists', label: '歌手', count: artists.length },
                  ] as { id: LibraryTab; label: string; count: number }[]
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative pb-2.5 text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                        active ? 'text-sky-400' : 'text-white/60'
                      }`}
                    >
                      {tab.label}
                      <span className="ml-1 text-xs opacity-70">{tab.count}</span>
                      {active && (
                        <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-sky-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </header>

        {/* Scrollable Library Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 pb-28">
          {!state ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-white/55 gap-2 py-16">
              <Radio size={36} className="opacity-60 animate-pulse" />
              <div className="text-sm font-medium">正在連線至電腦播放器 ({roomId})...</div>
              <div className="text-xs text-white/40 max-w-xs">
                請確認電腦端已開啟 AuraDeck，並保持在同一個網路或連線狀態。
              </div>
            </div>
          ) : library.length === 0 ? (
            <div className="py-16 text-center text-sm text-white/55">
              電腦端歌庫目前沒有歌曲，請先於電腦端匯入音樂。
            </div>
          ) : subView.type !== 'list' ? (
            <div className="space-y-1">
              {subViewTracks.map((t, idx) => {
                const isCurrent = t.id === track?.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => handlePlayFromList(subViewTracks, t.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition cursor-pointer ${
                      isCurrent ? 'bg-sky-500/20 text-sky-300' : 'hover:bg-white/8'
                    }`}
                  >
                    <span className="w-6 text-center text-xs text-white/45">{idx + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">{t.title}</div>
                      <div className="text-xs text-white/55 truncate">{t.artist}</div>
                    </div>
                    <span className="text-xs text-white/45 tabular-nums">
                      {formatTime(t.duration)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : activeTab === 'songs' ? (
            <div className="space-y-1">
              {filteredSongs.map((t) => {
                const isCurrent = t.id === track?.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => handlePlayFromList(filteredSongs, t.id)}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left transition cursor-pointer ${
                      isCurrent ? 'bg-sky-500/20 text-sky-300' : 'hover:bg-white/8'
                    }`}
                  >
                    <RemoteCoverThumb
                      albumKey={t.albumKey || `${t.album}|||${t.albumArtist || t.artist}`}
                      src={coverMap[t.albumKey || `${t.album}|||${t.albumArtist || t.artist}`]}
                      onVisible={requestCover}
                      className="w-11 h-11 rounded-xl shrink-0"
                      iconSize={18}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">{t.title}</div>
                      <div className="text-xs text-white/55 truncate">
                        {t.artist} · {t.album}
                      </div>
                    </div>
                    <span className="text-xs text-white/45 tabular-nums">
                      {formatTime(t.duration)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : activeTab === 'albums' ? (
            <div className="grid grid-cols-2 gap-3">
              {albums.map((alb) => (
                <button
                  key={alb.key}
                  onClick={() => setSubView({ type: 'album', name: alb.name, artist: alb.artist })}
                  className="p-3 rounded-2xl bg-white/6 hover:bg-white/10 text-left transition cursor-pointer"
                >
                  <div className="w-full aspect-square rounded-xl overflow-hidden mb-2.5 relative">
                    <RemoteCoverThumb
                      albumKey={alb.key}
                      src={coverMap[alb.key]}
                      onVisible={requestCover}
                      className="w-full h-full rounded-xl"
                      iconSize={38}
                    />
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-xs text-[10px] font-semibold text-white">
                      ♪ {alb.tracks.length}
                    </span>
                  </div>
                  <div className="text-sm font-semibold truncate">{alb.name}</div>
                  <div className="text-xs text-white/55 truncate">{alb.artist}</div>
                </button>
              ))}
            </div>
          ) : activeTab === 'artists' ? (
            <div className="space-y-1.5">
              {artists.map((art) => (
                <button
                  key={art.name}
                  onClick={() => setSubView({ type: 'artist', name: art.name })}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl bg-white/6 hover:bg-white/10 transition cursor-pointer"
                >
                  <RemoteCoverThumb
                    albumKey={art.coverKey}
                    src={coverMap[art.coverKey]}
                    onVisible={requestCover}
                    className="w-11 h-11 rounded-full shrink-0"
                    iconSize={20}
                  />
                  <span className="flex-1 text-left text-sm font-semibold truncate">{art.name}</span>
                  <span className="text-xs text-white/50 shrink-0">{art.tracks.length} 首</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              {composers.length === 0 ? (
                <div className="py-12 text-center text-xs text-white/50">沒有作曲家資訊</div>
              ) : (
                composers.map((comp) => (
                  <button
                    key={comp.name}
                    onClick={() => setSubView({ type: 'composer', name: comp.name })}
                    className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-white/6 hover:bg-white/10 transition cursor-pointer"
                  >
                    <span className="text-sm font-semibold truncate">{comp.name}</span>
                    <span className="text-xs text-white/50">{comp.tracks.length} 首</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* ==================== BOTTOM MINI PLAYER BAR ==================== */}
      <div className="fixed bottom-3 left-3 right-3 z-20">
        <div
          onClick={() => setPlayerExpanded(true)}
          className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-[#1c2334]/95 backdrop-blur-xl border border-white/12 shadow-2xl cursor-pointer active:scale-[0.99] transition"
        >
          {track?.coverDataUrl ? (
            <img
              src={track.coverDataUrl}
              alt={track.title}
              className="w-11 h-11 rounded-xl object-cover shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <Disc3 size={20} className="text-white/60" />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {track?.title ?? '尚未播放歌曲'}
            </div>
            <div className="text-xs text-white/60 truncate">
              {track?.artist ?? '點擊上方歌曲開始播放'}
            </div>
          </div>

          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => send({ type: 'toggle-play' })}
              disabled={!track}
              className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              {state?.isPlaying ? (
                <Pause size={20} fill="currentColor" />
              ) : (
                <Play size={20} fill="currentColor" className="ml-0.5" />
              )}
            </button>
            <button
              onClick={() => send({ type: 'next' })}
              disabled={!track}
              className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              <SkipForward size={19} fill="currentColor" />
            </button>
          </div>
        </div>
      </div>

      {/* ==================== FULL-SCREEN PLAYER (IMAGE 1 STYLE) ==================== */}
      {playerExpanded && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-between text-white overflow-hidden px-7 pt-4 pb-8"
          style={{
            background: `radial-gradient(circle at 25% 20%, ${c1}, #0c1424 72%, ${c2} 100%)`,
          }}
        >
          <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-2xl pointer-events-none" />

          {/* Top Collapse Handle matching Image 1 */}
          <div className="relative z-10 flex flex-col items-center pt-1 pb-2">
            <button
              onClick={() => {
                setOverlay('none');
                setPlayerExpanded(false);
              }}
              className="flex flex-col items-center gap-1 py-1 px-6 cursor-pointer"
              title="返回歌庫選歌"
            >
              <div className="w-10 h-1.5 rounded-full bg-white/35" />
              <span className="inline-flex items-center gap-1 text-[11px] text-white/60 mt-1">
                <ChevronDown size={13} />
                返回選歌
              </span>
            </button>
          </div>

          {/* Center: Lyrics / Queue / Main Artwork Player */}
          {overlay === 'lyrics' ? (
            <div className="relative z-10 flex-1 my-4 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <div className="min-w-0">
                  <div className="text-base font-bold truncate">{track?.title ?? '未播放'}</div>
                  <div className="text-xs text-white/65 truncate">{track?.artist}</div>
                </div>
                <button
                  onClick={() => setOverlay('none')}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              {parsedLyrics ? (
                <div className="flex-1 overflow-y-auto space-y-5 py-8 pr-2">
                  {parsedLyrics.lines.map((line, idx) => {
                    const active = parsedLyrics.synced && idx === activeLyricIndex;
                    return (
                      <button
                        key={`${idx}-${line.time}`}
                        ref={active ? activeLyricRef : undefined}
                        onClick={() => {
                          if (parsedLyrics.synced && line.time >= 0) {
                            setLocalTime(line.time);
                            send({ type: 'seek', time: line.time });
                          }
                        }}
                        className={`block w-full text-left transition-all duration-300 leading-snug cursor-pointer ${
                          active
                            ? 'text-2xl font-bold text-white'
                            : 'text-lg font-medium text-white/45 hover:text-white/75'
                        }`}
                      >
                        {line.text}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-sm text-white/55">
                  目前歌曲沒有歌詞
                </div>
              )}
            </div>
          ) : overlay === 'queue' ? (
            <div className="relative z-10 flex-1 my-4 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <div className="text-base font-bold">待播清單 ({state?.queue.length ?? 0})</div>
                <button
                  onClick={() => setOverlay('none')}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {(state?.queue ?? []).map((item, idx) => {
                  const active = idx === state?.queueIndex;
                  return (
                    <button
                      key={`${item.id}-${idx}`}
                      onClick={() => {
                        send({ type: 'play-queue-index', index: idx });
                        setOverlay('none');
                      }}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left transition cursor-pointer ${
                        active ? 'bg-white/20' : 'hover:bg-white/10'
                      }`}
                    >
                      {item.coverDataUrl ? (
                        <img
                          src={item.coverDataUrl}
                          alt={item.title}
                          className="w-11 h-11 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                          <Disc3 size={20} className="text-white/60" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate">{item.title}</div>
                        <div className="text-xs text-white/60 truncate">{item.artist}</div>
                      </div>
                      <span className="text-xs text-white/50 tabular-nums">
                        {formatTime(item.duration)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="relative z-10 flex-1 flex flex-col justify-evenly max-w-sm w-full mx-auto">
              {/* Album Cover */}
              <div className="flex items-center justify-center my-2">
                <div
                  className="w-full max-w-[290px] aspect-square rounded-2xl overflow-hidden shadow-[0_24px_55px_rgba(0,0,0,0.55)] transition-transform duration-300"
                  style={{ transform: state?.isPlaying ? 'scale(1)' : 'scale(0.92)' }}
                >
                  {track?.coverDataUrl ? (
                    <img
                      src={track.coverDataUrl}
                      alt={track.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-white/10 flex flex-col items-center justify-center text-white/45 gap-2">
                      <Disc3 size={68} strokeWidth={1.3} />
                      <span className="text-xs">{track ? track.album : '等待播放歌曲'}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Title + Artist + Star + More */}
              <div className="flex items-center justify-between gap-3 mt-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xl font-bold tracking-tight text-white truncate">
                    {track?.title ?? '尚未播放歌曲'}
                  </div>
                  <div className="text-base text-white/65 truncate mt-0.5">
                    {track?.artist ?? '點上方返回歌庫選歌'}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={() => send({ type: 'toggle-favorite' })}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 transition cursor-pointer"
                  >
                    <Star
                      size={21}
                      fill={track?.isFavorite ? '#ffffff' : 'none'}
                      className={track?.isFavorite ? 'text-white' : 'text-white/80'}
                    />
                  </button>
                  <button
                    onClick={() => send({ type: 'cycle-play-mode' })}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 transition cursor-pointer"
                  >
                    <MoreHorizontal size={22} />
                  </button>
                </div>
              </div>

              {/* Scrubber */}
              <div className="mt-3">
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  step={0.1}
                  value={Math.min(localTime, duration || 1)}
                  disabled={!track}
                  onMouseDown={() => setIsSeeking(true)}
                  onTouchStart={() => setIsSeeking(true)}
                  onChange={(e) => setLocalTime(parseFloat(e.target.value))}
                  onMouseUp={(e) => {
                    setIsSeeking(false);
                    send({ type: 'seek', time: parseFloat(e.currentTarget.value) });
                  }}
                  onTouchEnd={(e) => {
                    setIsSeeking(false);
                    send({ type: 'seek', time: parseFloat(e.currentTarget.value) });
                  }}
                  className="ios-slider w-full"
                  style={{
                    background: `linear-gradient(to right, rgba(255,255,255,0.85) ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
                    height: '6px',
                    borderRadius: '9999px',
                  }}
                />
                <div className="flex items-center justify-between text-xs text-white/55 tabular-nums mt-1.5">
                  <span>{formatTime(localTime)}</span>
                  <span>{formatRemainingTime(localTime, duration)}</span>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-around my-3">
                <button
                  onClick={() => send({ type: 'prev' })}
                  disabled={!track}
                  className="p-3 text-white active:scale-90 transition disabled:opacity-35 cursor-pointer"
                >
                  <Rewind size={36} fill="currentColor" />
                </button>

                <button
                  onClick={() => send({ type: 'toggle-play' })}
                  disabled={!track}
                  className="p-3 text-white active:scale-90 transition disabled:opacity-35 cursor-pointer"
                >
                  {state?.isPlaying ? (
                    <Pause size={46} fill="currentColor" />
                  ) : (
                    <Play size={46} fill="currentColor" className="ml-1" />
                  )}
                </button>

                <button
                  onClick={() => send({ type: 'next' })}
                  disabled={!track}
                  className="p-3 text-white active:scale-90 transition disabled:opacity-35 cursor-pointer"
                >
                  <FastForward size={36} fill="currentColor" />
                </button>
              </div>

              {/* Volume */}
              <div className="flex items-center gap-3 mt-1">
                <Volume1 size={16} className="text-white/55 shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  onChange={(e) => send({ type: 'volume', volume: parseFloat(e.target.value) })}
                  className="ios-slider flex-1"
                  style={{
                    background: `linear-gradient(to right, rgba(255,255,255,0.85) ${volume * 100}%, rgba(255,255,255,0.22) ${volume * 100}%)`,
                    height: '6px',
                    borderRadius: '9999px',
                  }}
                />
                <Volume2 size={18} className="text-white/55 shrink-0" />
              </div>
            </div>
          )}

          {/* Bottom 3-Icon Row */}
          <div className="relative z-10 flex items-center justify-around max-w-sm w-full mx-auto pt-3">
            <button
              onClick={() => setOverlay((o) => (o === 'lyrics' ? 'none' : 'lyrics'))}
              className={`p-2.5 rounded-xl transition cursor-pointer ${
                overlay === 'lyrics' ? 'bg-white/20 text-white' : 'text-white/65 hover:text-white'
              }`}
              title="歌詞"
            >
              <MessageSquareQuote size={22} />
            </button>

            <button
              onClick={() => send({ type: 'cycle-play-mode' })}
              className="flex flex-col items-center gap-0.5 p-2 rounded-xl text-white/75 hover:text-white transition cursor-pointer"
              title="切換播放模式"
            >
              {state?.playMode === 'shuffle' ? (
                <Shuffle size={21} className="text-sky-300" />
              ) : state?.playMode === 'repeat-one' ? (
                <Repeat1 size={21} className="text-sky-300" />
              ) : (
                <Radio size={21} />
              )}
              <span className="text-[10px] text-white/55">
                {state?.playMode === 'shuffle'
                  ? '隨機'
                  : state?.playMode === 'repeat-one'
                  ? '單曲循環'
                  : '順序播放'}
              </span>
            </button>

            <button
              onClick={() => setOverlay((o) => (o === 'queue' ? 'none' : 'queue'))}
              className={`p-2.5 rounded-xl transition cursor-pointer ${
                overlay === 'queue' ? 'bg-white/20 text-white' : 'text-white/65 hover:text-white'
              }`}
              title="播放清單"
            >
              <ListMusic size={22} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function RemoteCoverThumb({
  albumKey,
  src,
  onVisible,
  className,
  iconSize = 24,
}: {
  albumKey: string;
  src?: string;
  onVisible: (albumKey: string) => void;
  className: string;
  iconSize?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (src || !albumKey || !ref.current) return;
    const el = ref.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onVisible(albumKey);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [albumKey, src, onVisible]);

  return (
    <div
      ref={ref}
      className={`overflow-hidden bg-gradient-to-br from-indigo-500/25 to-sky-500/15 flex items-center justify-center ${className}`}
    >
      {src ? (
        <img src={src} alt="" loading="lazy" className="w-full h-full object-cover" />
      ) : (
        <Disc3 size={iconSize} className="text-white/45" />
      )}
    </div>
  );
}
