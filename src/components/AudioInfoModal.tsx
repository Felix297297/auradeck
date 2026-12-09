import { useEffect, useRef, useState } from 'react';
import { X, Copy, Check, Activity } from 'lucide-react';
import type { Track } from '../types/music';
import {
  formatBitrate,
  formatFileSize,
  formatQualityBadge,
  formatSampleRate,
  formatTime,
} from '../lib/format';

interface AudioInfoModalProps {
  track: Track;
  analyser: AnalyserNode | null;
  onEnableAnalyser: () => AnalyserNode | null;
  isCurrentPlaying: boolean;
  onClose: () => void;
}

export function AudioInfoModal({
  track,
  analyser,
  onEnableAnalyser,
  isCurrentPlaying,
  onClose,
}: AudioInfoModalProps) {
  const [copied, setCopied] = useState(false);
  const [showSpectrum, setShowSpectrum] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const nyquist = track.sampleRate ? `${(track.sampleRate / 2000).toFixed(2)} kHz (奈奎斯特)` : '未知';
  const dynamicRange = track.bitDepth ? `${Math.round(track.bitDepth * 6)} dB` : '未知';

  // Live spectrum visualizer using Web Audio API AnalyserNode
  useEffect(() => {
    if (!showSpectrum || !analyser || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    let rafId = 0;

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const barCount = 48;
      const step = Math.max(1, Math.floor(bufferLength / 2 / barCount));
      const barWidth = canvas.width / barCount - 2;

      for (let i = 0; i < barCount; i++) {
        const val = dataArray[i * step] / 255;
        const barHeight = Math.max(3, val * canvas.height);
        const x = i * (barWidth + 2);
        const y = canvas.height - barHeight;
        ctx.fillStyle = `hsl(${220 + i * 1.4}, 68%, 58%)`;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 3);
        ctx.fill();
      }
    };
    draw();
    return () => cancelAnimationFrame(rafId);
  }, [showSpectrum, analyser]);

  const handleCopyReport = () => {
    const report = [
      `音訊資訊報告 — ${track.title}`,
      `歌手: ${track.artist}`,
      `專輯: ${track.album}`,
      `質量: ${track.lossless ? '無損' : '有損'}`,
      `格式: ${track.format} (${track.codec})`,
      `採樣率: ${formatSampleRate(track.sampleRate)}`,
      `位深: ${track.bitDepth ? `${track.bitDepth}-bit` : '未知'}`,
      `位元率: ${formatBitrate(track.bitrate)}`,
      `時長: ${formatTime(track.duration)}`,
      `檔案大小: ${formatFileSize(track.fileSize)}`,
      `頻率範圍: 最高 ${nyquist}`,
      `理論動態範圍: ${dynamicRange}`,
    ].join('\n');
    navigator.clipboard.writeText(report).then(() => {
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
        className="w-full max-w-md max-h-[85vh] bg-[var(--bg-surface-2)] rounded-3xl shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
      >
        {/* Header matching Images 4, 5, 9, 10 */}
        <div className="px-6 pt-5 pb-3 flex items-start justify-between shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">音訊資訊</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {formatQualityBadge(track)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Cards */}
        <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-5">
          {/* Source File */}
          <section>
            <div className="text-xs font-semibold text-[var(--accent)] px-1 mb-2">來源檔案</div>
            <div className="bg-[var(--bg-surface)] rounded-2xl divide-y divide-[var(--border-subtle)] overflow-hidden">
              <InfoRow
                label="音質"
                value={track.lossless ? '無損' : '有損'}
                highlight={track.lossless}
              />
              <InfoRow label="格式" value={track.format} />
              <InfoRow label="編解碼器" value={track.codec} />
              <InfoRow label="採樣率" value={formatSampleRate(track.sampleRate)} />
              <InfoRow label="位深" value={track.bitDepth ? `${track.bitDepth}-bit` : '不適用'} />
              <InfoRow label="位元率" value={formatBitrate(track.bitrate)} />
              <InfoRow label="時長" value={formatTime(track.duration)} />
              <InfoRow label="檔案大小" value={formatFileSize(track.fileSize)} />
            </div>
          </section>

          {/* Signal */}
          <section>
            <div className="text-xs font-semibold text-[var(--accent)] px-1 mb-2">訊號</div>
            <div className="bg-[var(--bg-surface)] rounded-2xl divide-y divide-[var(--border-subtle)] overflow-hidden">
              <InfoRow label="頻率範圍" value={`最高 ${nyquist}`} />
              <InfoRow label="理論動態範圍" value={dynamicRange} />
            </div>
          </section>

          {/* Processing */}
          <section>
            <div className="text-xs font-semibold text-[var(--accent)] px-1 mb-2">處理</div>
            <div className="bg-[var(--bg-surface)] rounded-2xl divide-y divide-[var(--border-subtle)] overflow-hidden">
              <InfoRow label="播放器" value="AuraDeck Web Audio Engine" />
              <InfoRow label="訊號路徑" value="瀏覽器系統混音器" />
              {track.composer && <InfoRow label="作曲家" value={track.composer} />}
              {track.genre && <InfoRow label="流派" value={track.genre} />}
            </div>
          </section>

          {/* Spectrum Analysis */}
          <section>
            <div className="text-xs font-semibold text-[var(--accent)] px-1 mb-2">頻譜分析</div>
            <div className="bg-[var(--bg-surface)] rounded-2xl p-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    即時頻譜檢視
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    透過 Web Audio FFT 分析目前播放訊號
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (!showSpectrum) onEnableAnalyser();
                    setShowSpectrum((s) => !s);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-text)] text-xs font-semibold cursor-pointer"
                >
                  <Activity size={14} />
                  {showSpectrum ? '隱藏' : '檢視'}
                </button>
              </div>
              {showSpectrum && (
                <div className="mt-3 rounded-xl bg-[var(--bg-surface-2)] p-3">
                  {isCurrentPlaying && analyser ? (
                    <canvas ref={canvasRef} width={360} height={96} className="w-full h-24" />
                  ) : (
                    <div className="h-20 flex items-center justify-center text-xs text-[var(--text-muted)]">
                      請先播放此曲目以檢視即時頻譜
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Copy Report Button */}
          <div className="flex justify-center pt-1">
            <button
              onClick={handleCopyReport}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-soft-text)] hover:opacity-90 text-xs font-semibold transition cursor-pointer"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? '已複製報告' : '複製報告'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3 text-sm">
      <span className="text-[var(--text-primary)]">{label}</span>
      <span
        className={`text-right ${
          highlight ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-secondary)]'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
