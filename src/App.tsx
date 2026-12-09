import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Play, ListPlus, Info, Trash2, X } from 'lucide-react';
import { extractFilesFromDataTransfer } from './lib/dropFiles';
import type {
  ActiveView,
  AlbumSummary,
  ArtistSummary,
  ComposerSummary,
  FilterState,
  LibraryTab,
  RemotePlayerState,
  SortOption,
  Track,
} from './types/music';
import {
  clearAllTracks,
  deleteTrackRecord,
  getAllTracks,
  getTrackCoverBlob,
  requestPersistentStorage,
  saveTrackRecord,
  updateTrackFields,
} from './lib/db';
import {
  blobToCompressedDataUrl,
  isAudioFile,
  isLyricsFile,
  parseAudioFile,
} from './lib/audioParser';
import {
  createRemoteSync,
  getOrCreateHostRoomCode,
  type RemoteSyncHandle,
} from './lib/remoteSync';
import { usePlayer } from './hooks/usePlayer';
import { Sidebar } from './components/Sidebar';
import { OnboardingImport } from './components/OnboardingImport';
import { LibraryView } from './components/LibraryView';
import { AlbumDetailView } from './components/AlbumDetailView';
import { ArtistDetailView } from './components/ArtistDetailView';
import { PlayerBar } from './components/PlayerBar';
import { ExpandedPlayer } from './components/ExpandedPlayer';
import { LyricsView } from './components/LyricsView';
import { QueuePanel } from './components/QueuePanel';
import { FilterModal } from './components/FilterModal';
import { AudioInfoModal } from './components/AudioInfoModal';
import { MobileConnectModal } from './components/MobileConnectModal';
import { MobileRemoteView } from './components/MobileRemoteView';
import { ContextMenu, type ContextMenuItem } from './components/ContextMenu';

function stripExt(name: string): string {
  return name.replace(/\.[^/.]+$/, '').toLowerCase();
}

export default function App() {
  // Check if launched as Mobile Remote Controller via ?remote=CODE
  const remoteRoomParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('remote')?.trim().toUpperCase() || null;
  }, []);

  if (remoteRoomParam) {
    return <MobileRemoteView roomId={remoteRoomParam} />;
  }

  return <DesktopApp />;
}

function DesktopApp() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loadingDb, setLoadingDb] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);

  // Theme (Light & Dark)
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('auradeck_theme');
    if (saved) return saved === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('auradeck_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // Navigation & Library State
  const [activeView, setActiveView] = useState<ActiveView>({ type: 'library' });
  const [activeTab, setActiveTab] = useState<LibraryTab>('albums');
  const [searchQuery, setSearchQuery] = useState('');
  const [sort, setSort] = useState<SortOption>('newest');
  const [filter, setFilter] = useState<FilterState>({
    quality: 'all',
    format: 'all',
    metadata: 'all',
  });

  // Panels & Modals
  const [rightPanel, setRightPanel] = useState<'none' | 'lyrics' | 'queue'>('none');
  const [expandedOpen, setExpandedOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [audioInfoTrack, setAudioInfoTrack] = useState<Track | null>(null);
  const [remoteModalOpen, setRemoteModalOpen] = useState(false);
  const [remoteConnectedCount, setRemoteConnectedCount] = useState(0);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    items: ContextMenuItem[];
  } | null>(null);

  const roomId = useMemo(() => getOrCreateHostRoomCode(), []);
  const player = usePlayer();

  // Load persisted tracks from IndexedDB on mount
  useEffect(() => {
    requestPersistentStorage();
    getAllTracks()
      .then((loaded) => {
        setTracks(loaded);
      })
      .catch((err) => {
        console.error('Failed to load saved library:', err);
      })
      .finally(() => setLoadingDb(false));
  }, []);

  const handleClearLibrary = useCallback(async () => {
    if (!window.confirm('確定要清空整個歌庫嗎？此操作不會刪除你電腦原本的音檔。')) return;
    await clearAllTracks();
    setTracks([]);
    setActiveView({ type: 'library' });
  }, []);

  const handleDeleteTrack = useCallback(
    async (track: Track) => {
      if (!window.confirm(`確定要從歌庫移除「${track.title}」嗎？\n（此操作不會刪除你電腦上的本地檔案）`)) {
        return;
      }
      await deleteTrackRecord(track.id);
      setTracks((prev) => prev.filter((t) => t.id !== track.id));
      player.removeTrackFromQueue(track.id);
    },
    [player]
  );

  const handleDeleteAlbum = useCallback(
    async (album: AlbumSummary) => {
      if (
        !window.confirm(
          `確定要從歌庫移除專輯「${album.name}」（共 ${album.tracks.length} 首）嗎？\n（此操作不會刪除你電腦上的本地檔案）`
        )
      ) {
        return;
      }
      const ids = new Set(album.tracks.map((t) => t.id));
      await Promise.all(album.tracks.map((t) => deleteTrackRecord(t.id)));
      setTracks((prev) => prev.filter((t) => !ids.has(t.id)));
      for (const id of ids) {
        player.removeTrackFromQueue(id);
      }
      setActiveView((cur) =>
        cur.type === 'album' && cur.albumKey === album.key ? { type: 'library' } : cur
      );
    },
    [player]
  );

  const openTrackContextMenu = useCallback(
    (e: React.MouseEvent, track: Track, list: Track[], index: number) => {
      e.preventDefault();
      e.stopPropagation();
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        items: [
          {
            label: '立即播放',
            icon: <Play size={15} />,
            onClick: () => player.playTracks(list, index),
          },
          {
            label: '加入播放佇列',
            icon: <ListPlus size={15} />,
            onClick: () => player.addToQueue([track]),
          },
          {
            label: '音訊資訊',
            icon: <Info size={15} />,
            onClick: () => setAudioInfoTrack(track),
          },
          {
            label: '從歌庫移除歌曲',
            sublabel: '不會刪除本地檔案',
            icon: <Trash2 size={15} />,
            danger: true,
            onClick: () => handleDeleteTrack(track),
          },
        ],
      });
    },
    [player, handleDeleteTrack]
  );

  const openAlbumContextMenu = useCallback(
    (e: React.MouseEvent, album: AlbumSummary) => {
      e.preventDefault();
      e.stopPropagation();
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        items: [
          {
            label: '播放整張專輯',
            icon: <Play size={15} />,
            onClick: () => player.playTracks(album.tracks, 0),
          },
          {
            label: '加入播放佇列',
            icon: <ListPlus size={15} />,
            onClick: () => player.addToQueue(album.tracks),
          },
          {
            label: `從歌庫移除專輯 (${album.tracks.length} 首)`,
            sublabel: '不會刪除本地檔案',
            icon: <Trash2 size={15} />,
            danger: true,
            onClick: () => handleDeleteAlbum(album),
          },
        ],
      });
    },
    [player, handleDeleteAlbum]
  );

  // Import local audio + matching .lrc files
  const handleImportFiles = useCallback(async (fileList: FileList | File[]) => {
    const allFiles = Array.from(fileList);
    const audioFiles = allFiles.filter(isAudioFile);
    const lyricFiles = allFiles.filter(isLyricsFile);

    if (audioFiles.length === 0) return;

    setImporting(true);
    setImportProgress({ done: 0, total: audioFiles.length });

    // Pre-read any .lrc/.txt files keyed by basename
    const lyricMap = new Map<string, string>();
    for (const lf of lyricFiles) {
      try {
        lyricMap.set(stripExt(lf.name), await lf.text());
      } catch {
        // ignore
      }
    }

    const addedTracks: Track[] = [];
    for (let i = 0; i < audioFiles.length; i++) {
      const file = audioFiles[i];
      const matchingLyrics = lyricMap.get(stripExt(file.name));
      try {
        const { record, track } = await parseAudioFile(file, matchingLyrics);
        await saveTrackRecord(record);
        addedTracks.push(track);
      } catch (err) {
        console.error('Failed to import file:', file.name, err);
      }
      setImportProgress({ done: i + 1, total: audioFiles.length });
    }

    if (addedTracks.length > 0) {
      setTracks((prev) => [...addedTracks, ...prev]);
    }

    setImporting(false);
    setImportProgress(null);
  }, []);

  // Toggle favorite
  const handleToggleFavorite = useCallback(
    async (trackId: string) => {
      setTracks((prev) =>
        prev.map((t) => {
          if (t.id !== trackId) return t;
          const updated = { ...t, isFavorite: !t.isFavorite };
          updateTrackFields(trackId, { isFavorite: updated.isFavorite });
          player.syncTrackUpdate(updated);
          return updated;
        })
      );
    },
    [player]
  );

  // Save lyrics (from online search, local .lrc import, or manual edit)
  const handleSaveLyrics = useCallback(
    async (trackId: string, lyrics: string) => {
      await updateTrackFields(trackId, { lyrics });
      setTracks((prev) =>
        prev.map((t) => {
          if (t.id !== trackId) return t;
          const updated = { ...t, lyrics };
          player.syncTrackUpdate(updated);
          return updated;
        })
      );
    },
    [player]
  );

  // Filter + Search + Sort tracks
  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tracks.filter((t) => {
      if (q) {
        const hit =
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) ||
          t.composer.toLowerCase().includes(q) ||
          t.genre.toLowerCase().includes(q);
        if (!hit) return false;
      }

      if (filter.quality === 'hires' && !(t.bitDepth && t.bitDepth >= 24)) return false;
      if (filter.quality === 'cd' && !(t.lossless && (!t.bitDepth || t.bitDepth === 16)))
        return false;
      if (filter.quality === 'lossy' && t.lossless) return false;

      if (filter.format !== 'all' && t.format !== filter.format) return false;

      switch (filter.metadata) {
        case 'complete':
          if (!t.year || !t.genre || !t.coverUrl || !t.lyrics) return false;
          break;
        case 'missing-any':
          if (t.year && t.genre && t.coverUrl && t.lyrics && t.composer) return false;
          break;
        case 'missing-year':
          if (t.year) return false;
          break;
        case 'missing-genre':
          if (t.genre) return false;
          break;
        case 'missing-composer':
          if (t.composer) return false;
          break;
        case 'missing-lyrics':
          if (t.lyrics) return false;
          break;
        case 'missing-cover':
          if (t.coverUrl) return false;
          break;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sort) {
        case 'newest':
          return b.addedAt - a.addedAt;
        case 'oldest':
          return a.addedAt - b.addedAt;
        case 'size-desc':
          return b.fileSize - a.fileSize;
        case 'size-asc':
          return a.fileSize - b.fileSize;
        case 'title-asc':
          return a.title.localeCompare(b.title, 'zh-Hant');
        case 'title-desc':
          return b.title.localeCompare(a.title, 'zh-Hant');
        case 'artist-asc':
          return a.artist.localeCompare(b.artist, 'zh-Hant');
        case 'artist-desc':
          return b.artist.localeCompare(a.artist, 'zh-Hant');
        case 'album-asc':
          return a.album.localeCompare(b.album, 'zh-Hant');
        case 'album-desc':
          return b.album.localeCompare(a.album, 'zh-Hant');
        case 'year-desc':
          return (b.year ?? 0) - (a.year ?? 0);
        case 'year-asc':
          return (a.year ?? 9999) - (b.year ?? 9999);
        case 'genre-asc':
          return a.genre.localeCompare(b.genre, 'zh-Hant');
        case 'genre-desc':
          return b.genre.localeCompare(a.genre, 'zh-Hant');
        default:
          return 0;
      }
    });
    return sorted;
  }, [tracks, searchQuery, filter, sort]);

  // Group into Albums
  const albums = useMemo<AlbumSummary[]>(() => {
    const map = new Map<string, AlbumSummary>();
    for (const t of filteredTracks) {
      const artistKey = t.albumArtist || t.artist;
      const key = `${t.album}|||${artistKey}`;
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          name: t.album,
          artist: artistKey,
          year: t.year,
          coverUrl: t.coverUrl,
          tracks: [],
          totalDuration: 0,
          maxBitDepth: t.bitDepth,
          addedAt: t.addedAt,
          totalSize: 0,
          genre: t.genre,
        };
        map.set(key, entry);
      }
      entry.tracks.push(t);
      entry.totalDuration += t.duration;
      entry.totalSize += t.fileSize;
      if (!entry.coverUrl && t.coverUrl) entry.coverUrl = t.coverUrl;
      if (t.bitDepth && (!entry.maxBitDepth || t.bitDepth > entry.maxBitDepth)) {
        entry.maxBitDepth = t.bitDepth;
      }
      if (t.addedAt > entry.addedAt) entry.addedAt = t.addedAt;
    }

    const list = Array.from(map.values());
    for (const alb of list) {
      alb.tracks.sort(
        (a, b) => (a.discNo ?? 1) - (b.discNo ?? 1) || (a.trackNo ?? 999) - (b.trackNo ?? 999)
      );
    }

    list.sort((a, b) => {
      switch (sort) {
        case 'oldest':
          return a.addedAt - b.addedAt;
        case 'size-desc':
          return b.totalSize - a.totalSize;
        case 'size-asc':
          return a.totalSize - b.totalSize;
        case 'album-asc':
        case 'title-asc':
          return a.name.localeCompare(b.name, 'zh-Hant');
        case 'album-desc':
        case 'title-desc':
          return b.name.localeCompare(a.name, 'zh-Hant');
        case 'artist-asc':
          return a.artist.localeCompare(b.artist, 'zh-Hant');
        case 'artist-desc':
          return b.artist.localeCompare(a.artist, 'zh-Hant');
        case 'year-desc':
          return (b.year ?? 0) - (a.year ?? 0);
        case 'year-asc':
          return (a.year ?? 9999) - (b.year ?? 9999);
        default:
          return b.addedAt - a.addedAt;
      }
    });
    return list;
  }, [filteredTracks, sort]);

  // All albums (unfiltered, for direct navigation from PlayerBar)
  const allAlbumsMap = useMemo(() => {
    const map = new Map<string, AlbumSummary>();
    for (const t of tracks) {
      const artistKey = t.albumArtist || t.artist;
      const key = `${t.album}|||${artistKey}`;
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          name: t.album,
          artist: artistKey,
          year: t.year,
          coverUrl: t.coverUrl,
          tracks: [],
          totalDuration: 0,
          maxBitDepth: t.bitDepth,
          addedAt: t.addedAt,
          totalSize: 0,
          genre: t.genre,
        };
        map.set(key, entry);
      }
      entry.tracks.push(t);
      entry.totalDuration += t.duration;
      entry.totalSize += t.fileSize;
      if (!entry.coverUrl && t.coverUrl) entry.coverUrl = t.coverUrl;
    }
    for (const alb of map.values()) {
      alb.tracks.sort(
        (a, b) => (a.discNo ?? 1) - (b.discNo ?? 1) || (a.trackNo ?? 999) - (b.trackNo ?? 999)
      );
    }
    return map;
  }, [tracks]);

  // Group into Artists
  const artists = useMemo<ArtistSummary[]>(() => {
    const map = new Map<string, ArtistSummary>();
    for (const t of filteredTracks) {
      let entry = map.get(t.artist);
      if (!entry) {
        entry = { name: t.artist, coverUrl: t.coverUrl, albums: [], tracks: [] };
        map.set(t.artist, entry);
      }
      entry.tracks.push(t);
      if (!entry.coverUrl && t.coverUrl) entry.coverUrl = t.coverUrl;
    }
    for (const alb of albums) {
      const entry = map.get(alb.artist);
      if (entry) entry.albums.push(alb);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  }, [filteredTracks, albums]);

  // Group into Composers
  const composers = useMemo<ComposerSummary[]>(() => {
    const map = new Map<string, ComposerSummary>();
    for (const t of filteredTracks) {
      if (!t.composer) continue;
      let entry = map.get(t.composer);
      if (!entry) {
        entry = { name: t.composer, coverUrl: t.coverUrl, tracks: [] };
        map.set(t.composer, entry);
      }
      entry.tracks.push(t);
      if (!entry.coverUrl && t.coverUrl) entry.coverUrl = t.coverUrl;
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  }, [filteredTracks]);

  // Mobile Remote Host Sync
  const syncRef = useRef<RemoteSyncHandle | null>(null);
  const coverCacheRef = useRef<Map<string, string>>(new Map());
  const albumThumbCacheRef = useRef<Map<string, string>>(new Map());
  const latestPlayerRef = useRef(player);
  const latestTracksRef = useRef(tracks);
  const toggleFavRef = useRef(handleToggleFavorite);
  latestPlayerRef.current = player;
  latestTracksRef.current = tracks;
  toggleFavRef.current = handleToggleFavorite;

  const buildRemoteState = useCallback(async (): Promise<RemotePlayerState> => {
    const p = latestPlayerRef.current;
    const allTracks = latestTracksRef.current;
    const cur = p.currentTrack;

    const getCoverDataUrl = async (trackId: string): Promise<string | undefined> => {
      if (coverCacheRef.current.has(trackId)) {
        return coverCacheRef.current.get(trackId);
      }
      const blob = await getTrackCoverBlob(trackId);
      if (!blob) return undefined;
      const dataUrl = await blobToCompressedDataUrl(blob, 360);
      if (dataUrl) coverCacheRef.current.set(trackId, dataUrl);
      return dataUrl || undefined;
    };

    const currentCover = cur ? await getCoverDataUrl(cur.id) : undefined;
    const queueSlice = p.queue.slice(0, 40).map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      album: t.album,
      duration: t.duration,
      coverDataUrl: coverCacheRef.current.get(t.id),
    }));

    const librarySlice = allTracks.map((t) => ({
      id: t.id,
      albumKey: `${t.album}|||${t.albumArtist || t.artist}`,
      title: t.title,
      artist: t.artist,
      album: t.album,
      albumArtist: t.albumArtist,
      composer: t.composer,
      duration: t.duration,
      format: t.format,
      bitDepth: t.bitDepth,
      isFavorite: t.isFavorite,
      trackNo: t.trackNo,
      discNo: t.discNo,
    }));

    return {
      currentTrack: cur
        ? {
            id: cur.id,
            title: cur.title,
            artist: cur.artist,
            album: cur.album,
            duration: cur.duration,
            format: cur.format,
            bitDepth: cur.bitDepth,
            sampleRate: cur.sampleRate,
            isFavorite: cur.isFavorite,
            coverDataUrl: currentCover,
            dominantColors: cur.dominantColors,
            lyrics: cur.lyrics,
          }
        : null,
      isPlaying: p.isPlaying,
      currentTime: p.currentTime,
      duration: p.duration,
      volume: p.volume,
      isMuted: p.isMuted,
      playMode: p.playMode,
      queue: queueSlice,
      queueIndex: p.queueIndex,
      library: librarySlice,
      updatedAt: Date.now(),
    };
  }, []);

  useEffect(() => {
    const handle = createRemoteSync({
      roomId,
      role: 'host',
      onStatusChange: (status) => {
        setRemoteConnectedCount(status.remoteCount);
      },
      onCommand: (cmd) => {
        const p = latestPlayerRef.current;
        switch (cmd.type) {
          case 'toggle-play':
            p.togglePlay();
            break;
          case 'next':
            p.next();
            break;
          case 'prev':
            p.prev();
            break;
          case 'seek':
            p.seek(cmd.time);
            break;
          case 'volume':
            p.setVolume(cmd.volume);
            break;
          case 'cycle-play-mode':
            p.cyclePlayMode();
            break;
          case 'toggle-favorite':
            if (p.currentTrack) toggleFavRef.current(p.currentTrack.id);
            break;
          case 'play-queue-index':
            p.playTrackAtQueueIndex(cmd.index);
            break;
          case 'play-track': {
            const all = latestTracksRef.current;
            const byId = new Map(all.map((t) => [t.id, t]));
            const targetList =
              cmd.trackIds && cmd.trackIds.length > 0
                ? cmd.trackIds.map((id) => byId.get(id)).filter((t): t is Track => !!t)
                : all;
            const startIdx = Math.max(
              0,
              targetList.findIndex((t) => t.id === cmd.trackId)
            );
            if (targetList.length > 0) {
              p.playTracks(targetList, startIdx);
            }
            break;
          }
          case 'request-covers': {
            const keys = (cmd.albumKeys || []).slice(0, 24);
            if (keys.length === 0) break;
            (async () => {
              const all = latestTracksRef.current;
              const result: Record<string, string> = {};
              for (const albumKey of keys) {
                if (albumThumbCacheRef.current.has(albumKey)) {
                  const cached = albumThumbCacheRef.current.get(albumKey);
                  if (cached) result[albumKey] = cached;
                  continue;
                }
                const sampleTrack = all.find(
                  (t) => `${t.album}|||${t.albumArtist || t.artist}` === albumKey
                );
                if (!sampleTrack) continue;
                const blob = await getTrackCoverBlob(sampleTrack.id);
                if (blob) {
                  const thumb = await blobToCompressedDataUrl(blob, 180);
                  albumThumbCacheRef.current.set(albumKey, thumb);
                  if (thumb) result[albumKey] = thumb;
                } else {
                  albumThumbCacheRef.current.set(albumKey, '');
                }
              }
              if (Object.keys(result).length > 0) {
                syncRef.current?.sendCovers(result);
              }
            })();
            break;
          }
          case 'request-state':
            buildRemoteState().then((s) => syncRef.current?.sendState(s));
            break;
        }
      },
    });
    syncRef.current = handle;
    return () => handle.close();
  }, [roomId, buildRemoteState]);

  // Broadcast state updates to connected phones
  useEffect(() => {
    buildRemoteState().then((s) => syncRef.current?.sendState(s));
  }, [
    player.currentTrack?.id,
    player.currentTrack?.isFavorite,
    player.currentTrack?.lyrics,
    player.isPlaying,
    player.volume,
    player.isMuted,
    player.playMode,
    player.queueIndex,
    player.queue.length,
    tracks.length,
    Math.floor(player.currentTime),
    buildRemoteState,
  ]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        player.togglePlay();
      } else if (e.key === 'Escape') {
        setExpandedOpen(false);
        setFilterOpen(false);
        setAudioInfoTrack(null);
        setRemoteModalOpen(false);
        setShowImportModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [player]);

  const handleShufflePlay = useCallback(
    (list: Track[]) => {
      if (list.length === 0) return;
      player.setPlayMode('shuffle');
      const randomIndex = Math.floor(Math.random() * list.length);
      player.playTracks(list, randomIndex);
    },
    [player]
  );

  const handleToggleRightPanel = (panel: 'lyrics' | 'queue') => {
    setRightPanel((cur) => (cur === panel ? 'none' : panel));
  };

  // Resolve detail views
  const currentAlbumDetail =
    activeView.type === 'album' ? allAlbumsMap.get(activeView.albumKey) : undefined;

  const currentArtistTracks = useMemo(() => {
    if (activeView.type !== 'artist') return [];
    return tracks.filter(
      (t) => t.artist === activeView.artistName || t.albumArtist === activeView.artistName
    );
  }, [activeView, tracks]);

  const currentArtistAlbums = useMemo(() => {
    if (activeView.type !== 'artist') return [];
    return Array.from(allAlbumsMap.values()).filter((a) => a.artist === activeView.artistName);
  }, [activeView, allAlbumsMap]);

  const currentComposerTracks = useMemo(() => {
    if (activeView.type !== 'composer') return [];
    return tracks.filter((t) => t.composer === activeView.composerName);
  }, [activeView, tracks]);

  return (
    <div
      className="h-dvh w-screen flex flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]"
      onDragOver={(e) => e.preventDefault()}
      onDrop={async (e) => {
        if (tracks.length > 0 && (e.dataTransfer.items?.length || e.dataTransfer.files?.length)) {
          e.preventDefault();
          const extracted = await extractFilesFromDataTransfer(e.dataTransfer);
          if (extracted.length > 0) {
            handleImportFiles(extracted);
          }
        }
      }}
    >
      {/* Top Area: Sidebar + Main View + Optional Right Panel (Lyrics / Queue) */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          activeSection={tracks.length === 0 ? 'import' : 'library'}
          onGoLibrary={() => setActiveView({ type: 'library' })}
          onOpenImport={() => setShowImportModal(true)}
          onOpenRemote={() => setRemoteModalOpen(true)}
          onClearLibrary={handleClearLibrary}
          remoteConnectedCount={remoteConnectedCount}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          trackCount={tracks.length}
        />

        {/* Main Workspace */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {loadingDb ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[var(--text-secondary)]">
              正在載入你的歌庫...
            </div>
          ) : tracks.length === 0 ? (
            <OnboardingImport
              onImportFiles={handleImportFiles}
              importing={importing}
              importProgress={importProgress}
            />
          ) : activeView.type === 'album' && currentAlbumDetail ? (
            <AlbumDetailView
              album={currentAlbumDetail}
              currentTrackId={player.currentTrack?.id}
              isPlaying={player.isPlaying}
              onBack={() => setActiveView({ type: 'library' })}
              onPlayTracks={player.playTracks}
              onShufflePlay={handleShufflePlay}
              onAddToQueue={player.addToQueue}
              onOpenArtist={(artistName) => setActiveView({ type: 'artist', artistName })}
              onToggleFavorite={handleToggleFavorite}
              onOpenAudioInfo={(track) => setAudioInfoTrack(track)}
              onTrackContextMenu={openTrackContextMenu}
            />
          ) : activeView.type === 'artist' ? (
            <ArtistDetailView
              roleLabel="歌手"
              name={activeView.artistName}
              coverUrl={currentArtistTracks.find((t) => t.coverUrl)?.coverUrl}
              albums={currentArtistAlbums}
              tracks={currentArtistTracks}
              currentTrackId={player.currentTrack?.id}
              isPlaying={player.isPlaying}
              onBack={() => setActiveView({ type: 'library' })}
              onPlayTracks={player.playTracks}
              onShufflePlay={handleShufflePlay}
              onOpenAlbum={(albumKey) => setActiveView({ type: 'album', albumKey })}
              onToggleFavorite={handleToggleFavorite}
              onOpenAudioInfo={(track) => setAudioInfoTrack(track)}
              onTrackContextMenu={openTrackContextMenu}
              onAlbumContextMenu={openAlbumContextMenu}
            />
          ) : activeView.type === 'composer' ? (
            <ArtistDetailView
              roleLabel="作曲家"
              name={activeView.composerName}
              coverUrl={currentComposerTracks.find((t) => t.coverUrl)?.coverUrl}
              tracks={currentComposerTracks}
              currentTrackId={player.currentTrack?.id}
              isPlaying={player.isPlaying}
              onBack={() => setActiveView({ type: 'library' })}
              onPlayTracks={player.playTracks}
              onShufflePlay={handleShufflePlay}
              onOpenAlbum={(albumKey) => setActiveView({ type: 'album', albumKey })}
              onToggleFavorite={handleToggleFavorite}
              onOpenAudioInfo={(track) => setAudioInfoTrack(track)}
              onTrackContextMenu={openTrackContextMenu}
            />
          ) : (
            <LibraryView
              tracks={tracks}
              filteredTracks={filteredTracks}
              albums={albums}
              artists={artists}
              composers={composers}
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              sort={sort}
              onSortChange={setSort}
              filter={filter}
              onOpenFilter={() => setFilterOpen(true)}
              onOpenImport={() => setShowImportModal(true)}
              currentTrackId={player.currentTrack?.id}
              isPlaying={player.isPlaying}
              onPlayTracks={player.playTracks}
              onShufflePlay={handleShufflePlay}
              onOpenAlbum={(albumKey) => setActiveView({ type: 'album', albumKey })}
              onOpenArtist={(artistName) => setActiveView({ type: 'artist', artistName })}
              onOpenComposer={(composerName) => setActiveView({ type: 'composer', composerName })}
              onToggleFavorite={handleToggleFavorite}
              onOpenAudioInfo={(track) => setAudioInfoTrack(track)}
              onTrackContextMenu={openTrackContextMenu}
              onAlbumContextMenu={openAlbumContextMenu}
            />
          )}
        </main>

        {/* Collapsible Right Panel: Lyrics (like Image 11) or Queue */}
        {rightPanel !== 'none' && (
          <aside className="w-[320px] xl:w-[350px] shrink-0 bg-[var(--bg-rail)] border-l border-[var(--border-subtle)] flex flex-col overflow-hidden">
            {rightPanel === 'lyrics' ? (
              <>
                <div className="px-5 py-4 flex items-center justify-between border-b border-[var(--border-subtle)] shrink-0">
                  <span className="text-base font-semibold text-[var(--text-primary)]">歌詞</span>
                  <button
                    onClick={() => setRightPanel('none')}
                    className="p-1.5 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="flex-1 min-h-0">
                  <LyricsView
                    track={player.currentTrack}
                    currentTime={player.currentTime}
                    onSeek={player.seek}
                    onSaveLyrics={handleSaveLyrics}
                    variant="panel"
                  />
                </div>
              </>
            ) : (
              <QueuePanel
                queue={player.queue}
                queueIndex={player.queueIndex}
                isPlaying={player.isPlaying}
                onSelectIndex={player.playTrackAtQueueIndex}
                onRemoveTrack={player.removeTrackFromQueue}
                onClose={() => setRightPanel('none')}
              />
            )}
          </aside>
        )}
      </div>

      {/* Bottom Player Bar */}
      <PlayerBar
        track={player.currentTrack}
        isPlaying={player.isPlaying}
        currentTime={player.currentTime}
        duration={player.duration}
        volume={player.volume}
        isMuted={player.isMuted}
        playMode={player.playMode}
        rightPanel={rightPanel}
        remoteConnectedCount={remoteConnectedCount}
        onTogglePlay={player.togglePlay}
        onPrev={player.prev}
        onNext={player.next}
        onSeek={player.seek}
        onVolumeChange={player.setVolume}
        onToggleMute={player.toggleMute}
        onCyclePlayMode={player.cyclePlayMode}
        onToggleRightPanel={handleToggleRightPanel}
        onOpenExpanded={() => player.currentTrack && setExpandedOpen(true)}
        onOpenAlbum={(albumKey) => setActiveView({ type: 'album', albumKey })}
        onOpenArtist={(artistName) => setActiveView({ type: 'artist', artistName })}
        onOpenRemote={() => setRemoteModalOpen(true)}
      />

      {/* Full-Screen Expanded Player (like Image 13) */}
      {expandedOpen && player.currentTrack && (
        <ExpandedPlayer
          track={player.currentTrack}
          queue={player.queue}
          queueIndex={player.queueIndex}
          isPlaying={player.isPlaying}
          currentTime={player.currentTime}
          duration={player.duration}
          volume={player.volume}
          isMuted={player.isMuted}
          playMode={player.playMode}
          onClose={() => setExpandedOpen(false)}
          onTogglePlay={player.togglePlay}
          onPrev={player.prev}
          onNext={player.next}
          onSeek={player.seek}
          onVolumeChange={player.setVolume}
          onToggleMute={player.toggleMute}
          onSetPlayMode={player.setPlayMode}
          onToggleFavorite={handleToggleFavorite}
          onSaveLyrics={handleSaveLyrics}
          onSelectQueueIndex={player.playTrackAtQueueIndex}
          onRemoveQueueTrack={player.removeTrackFromQueue}
          onOpenAlbum={(albumKey) => setActiveView({ type: 'album', albumKey })}
          onOpenArtist={(artistName) => setActiveView({ type: 'artist', artistName })}
          onOpenAudioInfo={(track) => setAudioInfoTrack(track)}
        />
      )}

      {/* Import Modal */}
      {showImportModal && (
        <OnboardingImport
          isModal
          onClose={() => setShowImportModal(false)}
          onImportFiles={handleImportFiles}
          importing={importing}
          importProgress={importProgress}
        />
      )}

      {/* Filter Modal */}
      {filterOpen && (
        <FilterModal
          filter={filter}
          sort={sort}
          onApply={(nextFilter, nextSort) => {
            setFilter(nextFilter);
            setSort(nextSort);
          }}
          onClose={() => setFilterOpen(false)}
        />
      )}

      {/* Decoding ALAC / Lossless Indicator */}
      {player.isDecoding && (
        <div className="fixed top-4 right-4 z-[60] bg-[var(--accent)] text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-medium">
          <Loader2 size={15} className="animate-spin" />
          <span>正在無損解碼音檔（ALAC / 特殊格式）...</span>
        </div>
      )}

      {/* Playback Error Toast */}
      {player.playbackError && (
        <div className="fixed top-4 right-4 z-[60] max-w-sm bg-rose-600 text-white px-4 py-3 rounded-2xl shadow-xl flex items-start gap-3 text-xs leading-relaxed">
          <span className="flex-1">{player.playbackError}</span>
          <button
            onClick={player.clearPlaybackError}
            className="p-0.5 rounded-full hover:bg-white/20 cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Audio Info Modal */}
      {audioInfoTrack && (
        <AudioInfoModal
          track={audioInfoTrack}
          analyser={player.analyser}
          onEnableAnalyser={player.enableAnalyser}
          isCurrentPlaying={player.isPlaying && player.currentTrack?.id === audioInfoTrack.id}
          onClose={() => setAudioInfoTrack(null)}
        />
      )}

      {/* Mobile Connect QR Modal */}
      {remoteModalOpen && (
        <MobileConnectModal
          roomId={roomId}
          remoteConnectedCount={remoteConnectedCount}
          onClose={() => setRemoteModalOpen(false)}
        />
      )}

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenu.items}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}
