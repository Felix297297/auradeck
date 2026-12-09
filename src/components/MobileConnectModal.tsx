import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Smartphone, Copy, Check, ExternalLink, Wifi } from 'lucide-react';

interface MobileConnectModalProps {
  roomId: string;
  remoteConnectedCount: number;
  onClose: () => void;
}

export function MobileConnectModal({
  roomId,
  remoteConnectedCount,
  onClose,
}: MobileConnectModalProps) {
  const [remoteUrl, setRemoteUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const init = async () => {
      let host = window.location.host;
      try {
        const res = await fetch('/api/network-info');
        if (res.ok) {
          const info = (await res.json()) as { ip: string; port: number };
          if (info.ip && info.ip !== 'localhost') {
            host = `${info.ip}:${info.port}`;
          }
        }
      } catch {
        // Fallback to current window.location.host
      }
      const basePath = window.location.pathname || '/';
      const url = `${window.location.protocol}//${host}${basePath}?remote=${encodeURIComponent(roomId)}`;
      if (!active) return;
      setRemoteUrl(url);
      try {
        const qr = await QRCode.toDataURL(url, {
          width: 240,
          margin: 2,
          color: { dark: '#1a2030', light: '#ffffff' },
        });
        if (active) setQrDataUrl(qr);
      } catch {
        // ignore
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [roomId]);

  const handleCopy = () => {
    if (!remoteUrl) return;
    navigator.clipboard.writeText(remoteUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[var(--bg-surface)] rounded-3xl shadow-2xl border border-[var(--border-subtle)] p-6 relative"
      >
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Smartphone size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">手機遙控連線</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              手機掃描 QR Code 即可同步控制播放與音量
            </p>
          </div>
        </div>

        {/* Connection status pill */}
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[var(--bg-surface-2)] mb-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
            <Wifi size={15} className="text-[var(--accent)]" />
            <span>連線代碼：</span>
            <span className="font-mono font-bold tracking-wider text-[var(--accent)]">
              {roomId}
            </span>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
              remoteConnectedCount > 0
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
            }`}
          >
            {remoteConnectedCount > 0 ? `已連線 ${remoteConnectedCount} 部裝置` : '等待手機連線'}
          </span>
        </div>

        {/* QR Code */}
        <div className="flex flex-col items-center justify-center py-4 px-4 rounded-2xl bg-white border border-[var(--border-subtle)] mb-4">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="手機遙控 QR Code" className="w-52 h-52 rounded-xl" />
          ) : (
            <div className="w-52 h-52 flex items-center justify-center text-xs text-slate-400">
              正在產生 QR Code...
            </div>
          )}
          <div className="text-[11px] text-slate-500 mt-2 text-center">
            掃碼即可喺手機直接瀏覽歌庫、揀歌並遙控播放
          </div>
        </div>

        {/* URL Copy Bar */}
        <div className="flex items-center gap-2 mb-4">
          <input
            type="text"
            readOnly
            value={remoteUrl}
            className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-2)] text-xs text-[var(--text-secondary)] font-mono truncate focus:outline-none"
          />
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] transition cursor-pointer shrink-0"
          >
            {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
            {copied ? '已複製' : '複製'}
          </button>
        </div>

        {/* Local Preview Button */}
        <button
          onClick={() => {
            const basePath = window.location.pathname || '/';
            const previewUrl = `${window.location.origin}${basePath}?remote=${encodeURIComponent(roomId)}`;
            window.open(previewUrl, '_blank', 'width=410,height=840');
          }}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition cursor-pointer"
        >
          <ExternalLink size={16} />
          在視窗預覽手機遙控畫面
        </button>
      </div>
    </div>
  );
}
