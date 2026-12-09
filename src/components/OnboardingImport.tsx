import { useRef, useState } from 'react';
import { extractFilesFromDataTransfer } from '../lib/dropFiles';
import {
  UploadCloud,
  FolderOpen,
  FileAudio,
  Sparkles,
  Smartphone,
  FileText,
  X,
  Loader2,
} from 'lucide-react';

interface OnboardingImportProps {
  isModal?: boolean;
  onClose?: () => void;
  onImportFiles: (files: FileList | File[]) => Promise<void>;
  importing: boolean;
  importProgress: { done: number; total: number } | null;
}

const SUPPORTED_FORMATS = ['FLAC', 'MP3', 'M4A', 'WAV', 'OGG', 'OPUS', 'AAC', 'AIFF', 'LRC 歌詞'];

export function OnboardingImport({
  isModal = false,
  onClose,
  onImportFiles,
  importing,
  importProgress,
}: OnboardingImportProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const extracted = await extractFilesFromDataTransfer(e.dataTransfer);
    if (extracted.length > 0) {
      await onImportFiles(extracted);
      if (isModal && onClose) onClose();
    }
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await onImportFiles(e.target.files);
      e.target.value = '';
      if (isModal && onClose) onClose();
    }
  };

  const content = (
    <div
      className={`w-full ${
        isModal
          ? 'max-w-xl bg-[var(--bg-surface)] rounded-3xl p-7 shadow-2xl border border-[var(--border-subtle)] relative'
          : 'max-w-2xl mx-auto my-auto px-6 py-10'
      }`}
    >
      {isModal && onClose && (
        <button
          onClick={onClose}
          className="absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
        >
          <X size={20} />
        </button>
      )}

      <div className="text-center mb-7">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-xs font-semibold mb-4">
          <Sparkles size={14} />
          免安裝 App · 瀏覽器本地無損音樂庫
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mb-2">
          {isModal ? '匯入本地音樂與歌詞' : '歡迎來到你的專屬線上歌庫'}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
          將你準備好的音檔或整個資料夾直接拖放進來，系統會自動讀取專輯封面、歌手、作曲家、音質與歌詞，並安全儲存於本機瀏覽器。
        </p>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-3xl border-2 border-dashed p-8 sm:p-10 text-center transition-all duration-200 ${
          isDragging
            ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50 scale-[1.01]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/50'
        }`}
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        {importing ? (
          <div className="py-6 flex flex-col items-center gap-3">
            <Loader2 size={40} className="text-[var(--accent)] animate-spin" />
            <div className="text-base font-semibold text-[var(--text-primary)]">
              正在解析音樂元數據與封面...
            </div>
            {importProgress && (
              <div className="w-full max-w-xs">
                <div className="text-xs text-[var(--text-secondary)] mb-1.5">
                  已處理 {importProgress.done} / {importProgress.total} 個檔案
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-200 rounded-full"
                    style={{
                      width: `${Math.round((importProgress.done / Math.max(1, importProgress.total)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="w-16 h-16 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mx-auto mb-4">
              <UploadCloud size={32} strokeWidth={1.8} />
            </div>
            <div className="text-base font-semibold text-[var(--text-primary)] mb-1">
              拖放音檔、專輯資料夾或 .lrc 歌詞到此處
            </div>
            <div className="text-xs text-[var(--text-muted)] mb-6">
              同名 .lrc 歌詞檔會自動配對到對應歌曲
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium shadow-sm transition cursor-pointer"
              >
                <FileAudio size={17} />
                選擇音檔
              </button>
              <button
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] text-sm font-medium transition cursor-pointer"
              >
                <FolderOpen size={17} />
                選擇整個資料夾
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="audio/*,.flac,.mp3,.m4a,.wav,.ogg,.opus,.aac,.aiff,.lrc,.txt"
              onChange={handleFilesSelected}
              className="hidden"
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              onChange={handleFilesSelected}
              className="hidden"
            />
          </>
        )}
      </div>

      {/* Supported Format Pills */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 mt-5">
        {SUPPORTED_FORMATS.map((fmt) => (
          <span
            key={fmt}
            className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--bg-surface-2)] text-[var(--text-secondary)]"
          >
            {fmt}
          </span>
        ))}
      </div>

      {!isModal && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-8">
          <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <FileAudio size={18} className="text-[var(--accent)] mb-2" />
            <div className="text-xs font-semibold text-[var(--text-primary)] mb-0.5">
              自動整理歌庫
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
              依專輯、歌曲、歌手與作曲家分類，支援篩選與多維排序。
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <FileText size={18} className="text-[var(--accent)] mb-2" />
            <div className="text-xs font-semibold text-[var(--text-primary)] mb-0.5">
              動態同步歌詞
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
              讀取內嵌與本地 .lrc 歌詞，亦可一鍵線上搜尋歌詞。
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <Smartphone size={18} className="text-[var(--accent)] mb-2" />
            <div className="text-xs font-semibold text-[var(--text-primary)] mb-0.5">
              手機掃碼遙控
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
              同一 Wi-Fi 下手機掃碼即可遠端切歌、調音量與睇歌詞。
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl">
          {content}
        </div>
      </div>
    );
  }

  return <div className="flex-1 overflow-y-auto flex items-center justify-center">{content}</div>;
}
