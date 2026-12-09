import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayMode, Track } from '../types/music';
import { getTrackAudioBlob } from '../lib/db';
import { inferAudioMimeType } from '../lib/audioParser';
import {
  getCachedTranscodedBlob,
  needsTranscoding,
  transcodeToPlayableWav,
} from '../lib/audioTranscoder';

export interface PlayerController {
  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playMode: PlayMode;
  isDecoding: boolean;
  playbackError: string | null;
  clearPlaybackError: () => void;
  analyser: AnalyserNode | null;
  enableAnalyser: () => AnalyserNode | null;
  playTracks: (tracks: Track[], startIndex?: number) => void;
  playTrackAtQueueIndex: (index: number) => void;
  addToQueue: (tracks: Track[]) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  cyclePlayMode: () => void;
  setPlayMode: (mode: PlayMode) => void;
  syncTrackUpdate: (updated: Track) => void;
  removeTrackFromQueue: (trackId: string) => void;
}

export function usePlayer(): PlayerController {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const playRequestIdRef = useRef(0);

  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isDecoding, setIsDecoding] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [analyserState, setAnalyserState] = useState<AnalyserNode | null>(null);

  const [volume, setVolumeState] = useState<number>(() => {
    const saved = localStorage.getItem('auradeck_volume');
    return saved ? Math.min(1, Math.max(0, parseFloat(saved))) : 0.85;
  });
  const [isMuted, setIsMuted] = useState(false);
  const [playMode, setPlayMode] = useState<PlayMode>('sequential');

  const queueRef = useRef(queue);
  const queueIndexRef = useRef(queueIndex);
  const playModeRef = useRef(playMode);
  queueRef.current = queue;
  queueIndexRef.current = queueIndex;
  playModeRef.current = playMode;

  const currentTrack = queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null;

  // Lazily attach Web Audio AnalyserNode ONLY when the user opens the Spectrum Analyzer.
  // Never hijack <audio> during normal playback to avoid browser AudioContext silence issues.
  const enableAnalyser = useCallback((): AnalyserNode | null => {
    if (!audioRef.current) return null;
    if (analyserRef.current) {
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return analyserRef.current;
    }
    try {
      const ctx = new AudioContext();
      const source = ctx.createMediaElementSource(audioRef.current);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      setAnalyserState(analyser);
      return analyser;
    } catch {
      return null;
    }
  }, []);

  const loadAndPlayTrack = useCallback(async (track: Track, autoPlay = true) => {
    const audio = audioRef.current;
    if (!audio) return;

    const reqId = ++playRequestIdRef.current;
    setPlaybackError(null);
    setIsDecoding(false);

    const playBlobUrl = async (blob: Blob) => {
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
      const url = URL.createObjectURL(blob);
      activeObjectUrlRef.current = url;

      audio.pause();
      audio.src = url;
      audio.currentTime = 0;
      setCurrentTime(0);
      setDuration(track.duration || 0);

      if (autoPlay) {
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
          await audioCtxRef.current.resume().catch(() => {});
        }
        await audio.play();
        if (reqId === playRequestIdRef.current) {
          setIsPlaying(true);
        }
      }
    };

    try {
      const rawBlob = await getTrackAudioBlob(track.id);
      if (reqId !== playRequestIdRef.current) return;

      if (!rawBlob) {
        setPlaybackError(`找不到音檔「${track.title}」，請嘗試重新匯入。`);
        setIsPlaying(false);
        return;
      }

      // Check cached transcoded WAV first
      const cachedWav = getCachedTranscodedBlob(track.id);
      if (cachedWav) {
        await playBlobUrl(cachedWav);
        return;
      }

      // If known ALAC / unsupported codec, decode directly via FFmpeg WASM
      if (needsTranscoding(track)) {
        setIsDecoding(true);
        const wavBlob = await transcodeToPlayableWav(track.id, rawBlob, track.fileName);
        if (reqId !== playRequestIdRef.current) return;
        setIsDecoding(false);
        await playBlobUrl(wavBlob);
        return;
      }

      // Standard native browser playback
      const mimeType = inferAudioMimeType(track.fileName, rawBlob.type);
      const playableBlob =
        rawBlob.type === mimeType ? rawBlob : rawBlob.slice(0, rawBlob.size, mimeType);

      try {
        await playBlobUrl(playableBlob);
      } catch (nativeErr) {
        if (reqId !== playRequestIdRef.current) return;
        // Automatic fallback to FFmpeg WASM if browser rejects codec
        if (nativeErr instanceof Error && nativeErr.name === 'NotSupportedError') {
          setIsDecoding(true);
          const wavBlob = await transcodeToPlayableWav(track.id, rawBlob, track.fileName);
          if (reqId !== playRequestIdRef.current) return;
          setIsDecoding(false);
          await playBlobUrl(wavBlob);
          return;
        }
        throw nativeErr;
      }
    } catch (err) {
      if (reqId !== playRequestIdRef.current) return;
      setIsDecoding(false);
      console.error('Playback error for', track.fileName, err);
      const msg = `無法播放「${track.title}」：${err instanceof Error ? err.message : '未知錯誤'}`;
      setPlaybackError(msg);
      setIsPlaying(false);
    }
  }, []);

  const playTrackAtQueueIndex = useCallback(
    (index: number) => {
      const q = queueRef.current;
      if (index < 0 || index >= q.length) return;
      setQueueIndex(index);
      queueIndexRef.current = index;
      loadAndPlayTrack(q[index], true);
    },
    [loadAndPlayTrack]
  );

  const next = useCallback(() => {
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    const mode = playModeRef.current;
    if (q.length === 0) return;

    if (mode === 'repeat-one') {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }

    if (mode === 'shuffle' && q.length > 1) {
      let randIdx = idx;
      while (randIdx === idx) {
        randIdx = Math.floor(Math.random() * q.length);
      }
      playTrackAtQueueIndex(randIdx);
      return;
    }

    const nextIdx = (idx + 1) % q.length;
    playTrackAtQueueIndex(nextIdx);
  }, [playTrackAtQueueIndex]);

  const prev = useCallback(() => {
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (q.length === 0) return;

    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const prevIdx = (idx - 1 + q.length) % q.length;
    playTrackAtQueueIndex(prevIdx);
  }, [playTrackAtQueueIndex]);

  // Initialize HTMLAudioElement once
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = volume;
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      // Code 4 (MEDIA_ERR_SRC_NOT_SUPPORTED) is handled in loadAndPlayTrack via automatic WASM transcoding
      const code = audio.error?.code;
      if (code && code !== 4) {
        setPlaybackError(`音訊播放發生錯誤 (代碼 ${code})`);
      }
      setIsPlaying(false);
    };
    const onEnded = () => {
      const mode = playModeRef.current;
      const q = queueRef.current;
      const idx = queueIndexRef.current;
      if (mode === 'repeat-one') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else if (mode === 'shuffle' && q.length > 1) {
        let randIdx = idx;
        while (randIdx === idx) {
          randIdx = Math.floor(Math.random() * q.length);
        }
        setQueueIndex(randIdx);
        queueIndexRef.current = randIdx;
        loadAndPlayTrack(q[randIdx], true);
      } else if (idx + 1 < q.length) {
        setQueueIndex(idx + 1);
        queueIndexRef.current = idx + 1;
        loadAndPlayTrack(q[idx + 1], true);
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('ended', onEnded);
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
    };
  }, [loadAndPlayTrack]);

  // Media Session API for OS hardware media keys
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album,
      artwork: currentTrack.coverUrl ? [{ src: currentTrack.coverUrl }] : [],
    });
    navigator.mediaSession.setActionHandler('play', () => audioRef.current?.play());
    navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
    navigator.mediaSession.setActionHandler('previoustrack', prev);
    navigator.mediaSession.setActionHandler('nexttrack', next);
  }, [currentTrack, prev, next]);

  const playTracks = useCallback(
    (tracks: Track[], startIndex = 0) => {
      if (tracks.length === 0) return;
      const safeIdx = Math.max(0, Math.min(startIndex, tracks.length - 1));
      setQueue(tracks);
      setQueueIndex(safeIdx);
      queueRef.current = tracks;
      queueIndexRef.current = safeIdx;
      loadAndPlayTrack(tracks[safeIdx], true);
    },
    [loadAndPlayTrack]
  );

  const addToQueue = useCallback((tracks: Track[]) => {
    setQueue((prevQ) => [...prevQ, ...tracks]);
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    if (audio.paused) {
      if (!audio.src) {
        loadAndPlayTrack(currentTrack, true);
      } else {
        audio.play().catch((err) => {
          setPlaybackError(`播放失敗：${err instanceof Error ? err.message : '未知錯誤'}`);
        });
      }
    } else {
      audio.pause();
    }
  }, [currentTrack, loadAndPlayTrack]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Math.min(time, audio.duration || 0));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    localStorage.setItem('auradeck_volume', String(clamped));
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setIsMuted((prevMuted) => {
      const nextMuted = !prevMuted;
      audio.muted = nextMuted;
      return nextMuted;
    });
  }, []);

  const cyclePlayMode = useCallback(() => {
    setPlayMode((m) =>
      m === 'sequential' ? 'shuffle' : m === 'shuffle' ? 'repeat-one' : 'sequential'
    );
  }, []);

  const syncTrackUpdate = useCallback((updated: Track) => {
    setQueue((prevQ) => prevQ.map((t) => (t.id === updated.id ? updated : t)));
  }, []);

  const removeTrackFromQueue = useCallback((trackId: string) => {
    setQueue((prevQ) => {
      const idx = prevQ.findIndex((t) => t.id === trackId);
      if (idx === -1) return prevQ;
      const nextQ = prevQ.filter((t) => t.id !== trackId);
      setQueueIndex((cur) => {
        if (nextQ.length === 0) return -1;
        if (idx < cur) return cur - 1;
        if (idx === cur) return Math.min(cur, nextQ.length - 1);
        return cur;
      });
      return nextQ;
    });
  }, []);

  return {
    currentTrack,
    queue,
    queueIndex,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playMode,
    isDecoding,
    playbackError,
    clearPlaybackError: () => setPlaybackError(null),
    analyser: analyserState,
    enableAnalyser,
    playTracks,
    playTrackAtQueueIndex,
    addToQueue,
    togglePlay,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    cyclePlayMode,
    setPlayMode,
    syncTrackUpdate,
    removeTrackFromQueue,
  };
}
