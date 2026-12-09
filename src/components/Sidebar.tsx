import { Library, FolderPlus, Smartphone, Sun, Moon, Trash2 } from 'lucide-react';

interface SidebarProps {
  activeSection: 'library' | 'import';
  onGoLibrary: () => void;
  onOpenImport: () => void;
  onOpenRemote: () => void;
  onClearLibrary: () => void;
  remoteConnectedCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  trackCount: number;
}

export function Sidebar({
  activeSection,
  onGoLibrary,
  onOpenImport,
  onOpenRemote,
  onClearLibrary,
  remoteConnectedCount,
  isDark,
  onToggleTheme,
  trackCount,
}: SidebarProps) {
  return (
    <aside className="w-[74px] shrink-0 flex flex-col items-center justify-between py-4 bg-[var(--bg-rail)] border-r border-[var(--border-subtle)] select-none z-20">
      <div className="flex flex-col items-center gap-3 w-full px-2">
        {/* Brand Emblem */}
        <button
          onClick={onGoLibrary}
          title="AuraDeck 線上歌庫"
          className="w-11 h-11 rounded-2xl overflow-hidden shadow-md hover:scale-105 transition cursor-pointer mb-2"
        >
          <img src="./icon-192.png" alt="AuraDeck" className="w-full h-full object-cover" />
        </button>

        {/* Library */}
        <button
          onClick={onGoLibrary}
          className="group flex flex-col items-center gap-1 w-full cursor-pointer"
        >
          <div
            className={`w-12 h-8 rounded-full flex items-center justify-center transition-colors ${
              activeSection === 'library'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                : 'text-[var(--text-secondary)] group-hover:bg-[var(--bg-surface-hover)]'
            }`}
          >
            <Library size={19} />
          </div>
          <span
            className={`text-[11px] font-medium ${
              activeSection === 'library'
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            樂庫
          </span>
        </button>

        {/* Import */}
        <button
          onClick={onOpenImport}
          className="group flex flex-col items-center gap-1 w-full cursor-pointer"
        >
          <div
            className={`w-12 h-8 rounded-full flex items-center justify-center transition-colors relative ${
              activeSection === 'import'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                : 'text-[var(--text-secondary)] group-hover:bg-[var(--bg-surface-hover)]'
            }`}
          >
            <FolderPlus size={19} />
            {trackCount === 0 && (
              <span className="absolute -top-0.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </div>
          <span
            className={`text-[11px] font-medium ${
              activeSection === 'import'
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            匯入
          </span>
        </button>

        {/* Mobile Remote Connect */}
        <button
          onClick={onOpenRemote}
          className="group flex flex-col items-center gap-1 w-full cursor-pointer"
        >
          <div className="w-12 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] group-hover:bg-[var(--bg-surface-hover)] transition-colors relative">
            <Smartphone size={19} />
            {remoteConnectedCount > 0 && (
              <span className="absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center">
                {remoteConnectedCount}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">手機遙控</span>
        </button>
      </div>

      {/* Bottom Theme Toggle & Clear Library */}
      <div className="flex flex-col items-center gap-3 w-full px-2">
        {trackCount > 0 && (
          <button
            onClick={onClearLibrary}
            title="清空歌庫資料"
            className="group flex flex-col items-center gap-1 w-full cursor-pointer"
          >
            <div className="w-12 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] group-hover:bg-rose-500/15 group-hover:text-rose-500 transition-colors">
              <Trash2 size={18} />
            </div>
            <span className="text-[11px] font-medium text-[var(--text-secondary)] group-hover:text-rose-500">
              清空
            </span>
          </button>
        )}

        <button
          onClick={onToggleTheme}
          title={isDark ? '切換至淺色模式' : '切換至深色模式'}
          className="group flex flex-col items-center gap-1 w-full cursor-pointer"
        >
          <div className="w-12 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] group-hover:bg-[var(--bg-surface-hover)] transition-colors">
            {isDark ? <Sun size={19} /> : <Moon size={19} />}
          </div>
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            {isDark ? '淺色' : '深色'}
          </span>
        </button>
      </div>
    </aside>
  );
}
