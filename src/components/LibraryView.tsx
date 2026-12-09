import { useMemo, useRef, useState, useEffect } from 'react';
import {
  Search,
  X,
  ArrowUpDown,
  SlidersHorizontal,
  Music,
  Play,
  Shuffle,
  Heart,
  Info,
  Check,
  Clock,
  ArrowDownAZ,
  ArrowUpZA,
  User,
  Disc,
  Calendar,
  Shapes,
  ListOrdered,
} from 'lucide-react';
import type {
  AlbumSummary,
  ArtistSummary,
  ComposerSummary,
  FilterState,
  LibraryTab,
  SortOption,
  Track,
} from '../types/music';
import { CoverArt } from './CoverArt';
import { formatQualityShort, formatTime } from '../lib/format';

interface LibraryViewProps {
  tracks: Track[];
  filteredTracks: Track[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  composers: ComposerSummary[];
  activeTab: LibraryTab;
  onChangeTab: (tab: LibraryTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sort: SortOption;
  onSortChange: (s: SortOption) => void;
  filter: FilterState;
  onOpenFilter: () => void;
  onOpenImport: () => void;
  currentTrackId?: string;
  isPlaying: boolean;
  onPlayTracks: (tracks: Track[], startIndex?: number) => void;
  onShufflePlay: (tracks: Track[]) => void;
  onOpenAlbum: (albumKey: string) => void;
  onOpenArtist: (artistName: string) => void;
  onOpenComposer: (composerName: string) => void;
  onToggleFavorite: (trackId: string) => void;
  onOpenAudioInfo: (track: Track) => void;
  onTrackContextMenu: (e: React.MouseEvent, track: Track, list: Track[], index: number) => void;
  onAlbumContextMenu: (e: React.MouseEvent, album: AlbumSummary) => void;
}

const SORT_MENU_ITEMS: { value: SortOption; label: string; icon: React.ReactNode }[] = [
  { value: 'newest', label: '最新', icon: <Clock size={15} /> },
  { value: 'oldest', label: '最舊', icon: <Clock size={15} /> },
  { value: 'size-desc', label: '檔案大小 (由大至小)', icon: <ListOrdered size={15} /> },
  { value: 'size-asc', label: '檔案大小 (由小至大)', icon: <ListOrdered size={15} /> },
  { value: 'title-asc', label: '標題 (A-Z)', icon: <ArrowDownAZ size={15} /> },
  { value: 'title-desc', label: '標題 (Z-A)', icon: <ArrowUpZA size={15} /> },
  { value: 'artist-asc', label: '歌手 (A-Z)', icon: <User size={15} /> },
  { value: 'artist-desc', label: '歌手 (Z-A)', icon: <User size={15} /> },
  { value: 'album-asc', label: '專輯 (A-Z)', icon: <Disc size={15} /> },
  { value: 'album-desc', label: '專輯 (Z-A)', icon: <Disc size={15} /> },
  { value: 'year-desc', label: '發行日期 (最新)', icon: <Calendar size={15} /> },
  { value: 'year-asc', label: '發行日期 (最舊)', icon: <Calendar size={15} /> },
  { value: 'genre-asc', label: '流派 (A-Z)', icon: <Shapes size={15} /> },
  { value: 'genre-desc', label: '流派 (Z-A)', icon: <Shapes size={15} /> },
];

export function LibraryView({
  tracks,
  filteredTracks,
  albums,
  artists,
  composers,
  activeTab,
  onChangeTab,
  searchQuery,
  onSearchChange,
  sort,
  onSortChange,
  filter,
  onOpenFilter,
  onOpenImport,
  currentTrackId,
  isPlaying,
  onPlayTracks,
  onShufflePlay,
  onOpenAlbum,
  onOpenArtist,
  onOpenComposer,
  onToggleFavorite,
  onOpenAudioInfo,
  onTrackContextMenu,
  onAlbumContextMenu,
}: LibraryViewProps) {
  const [sortOpen, setSortOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const currentSortLabel = useMemo(
    () => SORT_MENU_ITEMS.find((i) => i.value === sort)?.label ?? '最新',
    [sort]
  );

  const activeFilterCount =
    (filter.quality !== 'all' ? 1 : 0) +
    (filter.format !== 'all' ? 1 : 0) +
    (filter.metadata !== 'all' ? 1 : 0);

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
      {/* Top Header with Center Search Bar */}
      <header className="px-6 pt-4 pb-2 flex items-center justify-between gap-4 shrink-0">
        <div className="hidden md:flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] shrink-0">
          <span>我的歌庫</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--bg-surface-2)] text-[var(--text-muted)]">
            {tracks.length} 首
          </span>
        </div>

        {/* Centered Search Bar */}
        <div className="flex-1 max-w-xl mx-auto relative">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="搜尋專輯、歌曲、歌手..."
            className="w-full pl-10 pr-9 py-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Spacer to keep search bar centered */}
        <div className="hidden md:block w-24 shrink-0" />
      </header>

      {/* Category Tabs (歌曲 / 專輯 / 歌手) */}
      <div className="px-6 border-b border-[var(--border-subtle)] flex items-center gap-6 shrink-0 overflow-x-auto">
        {(
          [
            { id: 'songs', label: '歌曲', count: filteredTracks.length },
            { id: 'albums', label: '專輯', count: albums.length },
            { id: 'artists', label: '歌手', count: artists.length },
          ] as { id: LibraryTab; label: string; count: number }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`relative py-3 text-sm font-medium transition whitespace-nowrap cursor-pointer ${
                active
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
              <span className="ml-1.5 text-xs opacity-75">{tab.count}</span>
              {active && (
                <span className="absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full bg-[var(--accent)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {/* Sub-toolbar: Count + Shuffle Play on left, Sort & Filter on right */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onShufflePlay(filteredTracks.length > 0 ? filteredTracks : tracks)}
              disabled={tracks.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold shadow-sm transition active:scale-95 disabled:opacity-40 cursor-pointer"
            >
              <Shuffle size={14} />
              <span>隨機播放</span>
            </button>
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {activeTab === 'albums' && `${albums.length} 張專輯`}
              {activeTab === 'songs' && `${filteredTracks.length} 首歌曲`}
              {activeTab === 'artists' && `${artists.length} 位歌手`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Sort Dropdown */}
            <div className="relative" ref={sortMenuRef}>
              <button
                onClick={() => setSortOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] transition cursor-pointer"
              >
                <ArrowUpDown size={14} />
                <span>{currentSortLabel}</span>
              </button>

              {sortOpen && (
                <div className="absolute right-0 mt-2 w-56 max-h-80 overflow-y-auto rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xl py-1.5 z-40">
                  {SORT_MENU_ITEMS.map((item) => {
                    const selected = sort === item.value;
                    return (
                      <button
                        key={item.value}
                        onClick={() => {
                          onSortChange(item.value);
                          setSortOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between transition cursor-pointer ${
                          selected
                            ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          {item.icon}
                          {item.label}
                        </span>
                        {selected && <Check size={14} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Filter Button */}
            <button
              onClick={onOpenFilter}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                activeFilterCount > 0
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                  : 'bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal size={14} />
              <span>過濾器</span>
              {activeFilterCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[var(--accent)] text-white text-[10px]">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Content Grid / List */}
        {activeTab === 'albums' && (
          albums.length === 0 ? (
            <EmptySearchResult />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5 pb-8">
              {albums.map((album) => (
                <div
                  key={album.key}
                  onClick={() => onOpenAlbum(album.key)}
                  onContextMenu={(e) => onAlbumContextMenu(e, album)}
                  className="group cursor-pointer flex flex-col"
                >
                  <div
                    className="relative aspect-square rounded-2xl overflow-hidden bg-[var(--bg-surface)] mb-2.5 transition-transform duration-200 group-hover:scale-[1.02]"
                    style={{ boxShadow: 'var(--shadow-card)' }}
                  >
                    <CoverArt
                      src={album.coverUrl}
                      alt={album.name}
                      className="w-full h-full"
                      iconSize={44}
                    />
                    {/* Track count badge like Image 3 */}
                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-white/90 dark:bg-black/75 backdrop-blur-xs text-[11px] font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1 shadow-xs">
                      <Music size={10} />
                      {album.tracks.length}
                    </div>
                    {/* Hover Play Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayTracks(album.tracks, 0);
                      }}
                      title="播放整張專輯"
                      className="absolute bottom-2 left-2 w-10 h-10 rounded-full bg-[var(--accent)] text-white flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all cursor-pointer"
                    >
                      <Play size={18} fill="currentColor" className="ml-0.5" />
                    </button>
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {album.name}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenArtist(album.artist);
                    }}
                    className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:underline truncate text-left cursor-pointer"
                  >
                    {album.artist}
                  </button>
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === 'songs' && (
          filteredTracks.length === 0 ? (
            <EmptySearchResult />
          ) : (
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden mb-8">
              <div className="grid grid-cols-[44px_1fr_140px_140px_76px_64px_64px] max-md:grid-cols-[36px_1fr_70px_54px] items-center px-4 py-2.5 text-xs font-medium text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <span className="text-center">#</span>
                <span>標題</span>
                <span className="hidden md:block">歌手</span>
                <span className="hidden md:block">專輯</span>
                <span className="text-right">音質</span>
                <span className="text-right">時長</span>
                <span className="hidden md:block text-right">操作</span>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {filteredTracks.map((track, idx) => {
                  const isCurrent = track.id === currentTrackId;
                  return (
                    <div
                      key={track.id}
                      onClick={() => onPlayTracks(filteredTracks, idx)}
                      onContextMenu={(e) => onTrackContextMenu(e, track, filteredTracks, idx)}
                      className={`group grid grid-cols-[44px_1fr_140px_140px_76px_64px_64px] max-md:grid-cols-[36px_1fr_70px_54px] items-center px-4 py-2.5 text-sm transition cursor-pointer ${
                        isCurrent
                          ? 'bg-[var(--accent-soft)]/70 text-[var(--accent-soft-text)]'
                          : 'hover:bg-[var(--bg-surface-hover)]/70'
                      }`}
                    >
                      {/* Index or Equalizer */}
                      <div className="flex items-center justify-center text-xs text-[var(--text-muted)]">
                        {isCurrent && isPlaying ? (
                          <div className="flex items-end gap-[2px] h-3.5">
                            <span className="w-[3px] h-full bg-[var(--accent)] rounded-full eq-bar-1" />
                            <span className="w-[3px] h-full bg-[var(--accent)] rounded-full eq-bar-2" />
                            <span className="w-[3px] h-full bg-[var(--accent)] rounded-full eq-bar-3" />
                          </div>
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </div>

                      {/* Cover + Title */}
                      <div className="flex items-center gap-3 min-w-0 pr-3">
                        <CoverArt
                          src={track.coverUrl}
                          alt={track.title}
                          className="w-10 h-10 rounded-lg"
                          iconSize={18}
                        />
                        <div className="min-w-0">
                          <div className="font-medium truncate text-[var(--text-primary)]">
                            {track.title}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] truncate md:hidden">
                            {track.artist}
                          </div>
                        </div>
                      </div>

                      {/* Artist */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenArtist(track.artist);
                        }}
                        className="hidden md:block text-left text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:underline truncate pr-2 cursor-pointer"
                      >
                        {track.artist}
                      </button>

                      {/* Album */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenAlbum(`${track.album}|||${track.albumArtist || track.artist}`);
                        }}
                        className="hidden md:block text-left text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:underline truncate pr-2 cursor-pointer"
                      >
                        {track.album}
                      </button>

                      {/* Quality */}
                      <div className="text-right text-xs text-[var(--text-secondary)]">
                        {formatQualityShort(track)}
                      </div>

                      {/* Duration */}
                      <div className="text-right text-xs text-[var(--text-secondary)] tabular-nums">
                        {formatTime(track.duration)}
                      </div>

                      {/* Actions */}
                      <div
                        className="hidden md:flex items-center justify-end gap-1"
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
          )
        )}

        {activeTab === 'artists' && (
          artists.length === 0 ? (
            <EmptySearchResult />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5 pb-8">
              {artists.map((artist) => (
                <div
                  key={artist.name}
                  onClick={() => onOpenArtist(artist.name)}
                  className="group cursor-pointer flex flex-col items-center text-center p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/40 transition"
                >
                  <CoverArt
                    src={artist.coverUrl}
                    alt={artist.name}
                    className="w-24 h-24 rounded-full mb-3 shadow-md group-hover:scale-105 transition-transform"
                    iconSize={36}
                  />
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate w-full">
                    {artist.name}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {artist.albums.length} 張專輯 · {artist.tracks.length} 首
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === 'composers' && (
          composers.length === 0 ? (
            <div className="py-16 text-center text-sm text-[var(--text-secondary)]">
              目前曲目尚未包含作曲家標籤，或沒有符合搜尋的結果。
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 pb-8">
              {composers.map((comp) => (
                <div
                  key={comp.name}
                  onClick={() => onOpenComposer(comp.name)}
                  className="group cursor-pointer flex items-center gap-3.5 p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/40 transition"
                >
                  <CoverArt
                    src={comp.coverUrl}
                    alt={comp.name}
                    className="w-12 h-12 rounded-xl"
                    iconSize={22}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {comp.name}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {comp.tracks.length} 首作品
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}

function EmptySearchResult() {
  return (
    <div className="py-20 text-center text-sm text-[var(--text-secondary)]">
      沒有找到符合條件的音樂，請嘗試調整搜尋關鍵字或過濾條件。
    </div>
  );
}
