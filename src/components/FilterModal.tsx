import { useState } from 'react';
import type { FilterState, MetadataFilter, QualityFilter, SortOption } from '../types/music';

interface FilterModalProps {
  filter: FilterState;
  sort: SortOption;
  onApply: (filter: FilterState, sort: SortOption) => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: { value: QualityFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'hires', label: '高解析 (24-bit)' },
  { value: 'cd', label: 'CD (16-bit)' },
  { value: 'lossy', label: '有損' },
];

const FORMAT_OPTIONS = [
  'all',
  'FLAC',
  'MP3',
  'M4A / MP4',
  'AAC',
  'ALAC',
  'OPUS',
  'OGG',
  'WAV',
  'AIFF',
];

const METADATA_OPTIONS: { value: MetadataFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'complete', label: '完整元數據' },
  { value: 'missing-any', label: '缺少任何元數據' },
  { value: 'missing-year', label: '缺少年份' },
  { value: 'missing-genre', label: '缺少流派' },
  { value: 'missing-composer', label: '缺少作曲家' },
  { value: 'missing-lyrics', label: '缺少歌詞' },
  { value: 'missing-cover', label: '缺少封面' },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'newest', label: '最新' },
  { value: 'oldest', label: '最舊' },
  { value: 'size-desc', label: '檔案大小 (由大至小)' },
  { value: 'size-asc', label: '檔案大小 (由小至大)' },
  { value: 'title-asc', label: '標題 (A-Z)' },
  { value: 'title-desc', label: '標題 (Z-A)' },
  { value: 'artist-asc', label: '歌手 (A-Z)' },
  { value: 'artist-desc', label: '歌手 (Z-A)' },
  { value: 'album-asc', label: '專輯 (A-Z)' },
  { value: 'album-desc', label: '專輯 (Z-A)' },
  { value: 'year-desc', label: '發行日期 (最新)' },
  { value: 'year-asc', label: '發行日期 (最舊)' },
  { value: 'genre-asc', label: '流派 (A-Z)' },
  { value: 'genre-desc', label: '流派 (Z-A)' },
];

export function FilterModal({ filter, sort, onApply, onClose }: FilterModalProps) {
  const [draftFilter, setDraftFilter] = useState<FilterState>(filter);
  const [draftSort, setDraftSort] = useState<SortOption>(sort);

  const handleReset = () => {
    setDraftFilter({ quality: 'all', format: 'all', metadata: 'all' });
    setDraftSort('newest');
  };

  const chipClass = (active: boolean) =>
    `px-3.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
      active
        ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)] border-transparent'
        : 'bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[85vh] bg-[var(--bg-surface)] rounded-3xl shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">過濾器</h2>
          <button
            onClick={handleReset}
            className="text-sm font-medium text-[var(--accent)] hover:underline cursor-pointer"
          >
            重置
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Quality */}
          <div>
            <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5">音質</div>
            <div className="flex flex-wrap gap-2">
              {QUALITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setDraftFilter((f) => ({ ...f, quality: opt.value }))}
                  className={chipClass(draftFilter.quality === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Format */}
          <div>
            <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5">格式</div>
            <div className="flex flex-wrap gap-2">
              {FORMAT_OPTIONS.map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => setDraftFilter((f) => ({ ...f, format: fmt }))}
                  className={chipClass(draftFilter.format === fmt)}
                >
                  {fmt === 'all' ? '全部' : fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Metadata */}
          <div>
            <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5">元數據</div>
            <div className="flex flex-wrap gap-2">
              {METADATA_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setDraftFilter((f) => ({ ...f, metadata: opt.value }))}
                  className={chipClass(draftFilter.metadata === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sort */}
          <div>
            <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5">排序</div>
            <div className="flex flex-wrap gap-2">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setDraftSort(opt.value)}
                  className={chipClass(draftSort === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <button
            onClick={() => {
              onApply(draftFilter, draftSort);
              onClose();
            }}
            className="w-full py-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition cursor-pointer"
          >
            套用
          </button>
        </div>
      </div>
    </div>
  );
}
