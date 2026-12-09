import { useEffect, useRef } from 'react';

export interface ContextMenuItem {
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
  danger?: boolean;
  onClick: () => void;
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onScroll = () => onClose();

    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onClose]);

  // Clamp coordinates so menu never overflows screen edges
  const menuWidth = 230;
  const menuHeight = items.length * 44 + 16;
  const left = Math.min(x, window.innerWidth - menuWidth - 12);
  const top = Math.min(y, window.innerHeight - menuHeight - 12);

  return (
    <div
      ref={menuRef}
      style={{ left: Math.max(8, left), top: Math.max(8, top), width: menuWidth }}
      className="fixed z-[70] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl py-1.5 backdrop-blur-xl select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((item, idx) => (
        <button
          key={idx}
          onClick={() => {
            item.onClick();
            onClose();
          }}
          className={`w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 transition cursor-pointer ${
            item.danger
              ? 'text-rose-500 hover:bg-rose-500/12'
              : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
          }`}
        >
          {item.icon && <span className="shrink-0">{item.icon}</span>}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium truncate">{item.label}</div>
            {item.sublabel && (
              <div className="text-[10px] opacity-65 truncate">{item.sublabel}</div>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}
