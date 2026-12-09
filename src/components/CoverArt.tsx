import { Disc3 } from 'lucide-react';

interface CoverArtProps {
  src?: string;
  alt: string;
  className?: string;
  iconSize?: number;
}

export function CoverArt({ src, alt, className = 'w-12 h-12 rounded-xl', iconSize = 24 }: CoverArtProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className={`object-cover select-none shrink-0 ${className}`}
      />
    );
  }
  return (
    <div
      className={`flex items-center justify-center shrink-0 bg-gradient-to-br from-indigo-500/25 via-slate-500/20 to-sky-500/25 text-[var(--accent)] select-none ${className}`}
    >
      <Disc3 size={iconSize} strokeWidth={1.6} />
    </div>
  );
}
