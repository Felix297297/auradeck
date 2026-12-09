import Peer, { type DataConnection } from 'peerjs';
import type { RemoteCommand, RemotePlayerState } from '../types/music';

export interface RemoteSyncHandle {
  sendState: (state: RemotePlayerState) => void;
  sendCovers: (covers: Record<string, string>) => void;
  sendCommand: (cmd: RemoteCommand) => void;
  close: () => void;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getOrCreateHostRoomCode(): string {
  const key = 'auradeck_room_code';
  const existing = sessionStorage.getItem(key);
  if (existing && /^[A-Z0-9]{6}$/.test(existing)) return existing;
  const fresh = generateRoomCode();
  sessionStorage.setItem(key, fresh);
  return fresh;
}

interface Envelope {
  id: string;
  type: 'state' | 'covers' | 'command';
  payload: RemotePlayerState | Record<string, string> | RemoteCommand;
}

export function createRemoteSync(options: {
  roomId: string;
  role: 'host' | 'remote';
  onState?: (state: RemotePlayerState) => void;
  onCovers?: (covers: Record<string, string>) => void;
  onCommand?: (cmd: RemoteCommand) => void;
  onStatusChange?: (info: { connected: boolean; remoteCount: number; hostConnected: boolean }) => void;
}): RemoteSyncHandle {
  const { roomId, role, onState, onCovers, onCommand, onStatusChange } = options;
  const normalizedRoom = roomId.toUpperCase();
  const hostPeerId = `auradeck-host-${normalizedRoom}`;

  let ws: WebSocket | null = null;
  let wsConnected = false;
  let wsRemoteCount = 0;
  let wsHostConnected = false;
  let reconnectTimer: number | null = null;
  let closed = false;
  let lastStatePayload: RemotePlayerState | null = null;

  // WebRTC P2P (PeerJS) — works even on static hosting (Vercel / Cloudflare / GitHub Pages)
  let peer: Peer | null = null;
  const peerConns = new Set<DataConnection>();
  let p2pHostConnected = false;

  // Deduplicate messages received over multiple transports (WS + PeerJS + BroadcastChannel)
  const seenIds = new Set<string>();
  const handleEnvelope = (env: Envelope) => {
    if (!env || typeof env !== 'object' || !env.type) return;
    if (env.id) {
      if (seenIds.has(env.id)) return;
      seenIds.add(env.id);
      if (seenIds.size > 200) {
        const first = seenIds.values().next().value;
        if (first) seenIds.delete(first);
      }
    }
    if (role === 'remote' && env.type === 'state' && env.payload) {
      onState?.(env.payload as RemotePlayerState);
    } else if (role === 'remote' && env.type === 'covers' && env.payload) {
      onCovers?.(env.payload as Record<string, string>);
    } else if (role === 'host' && env.type === 'command' && env.payload) {
      onCommand?.(env.payload as RemoteCommand);
    }
  };

  const emitStatus = () => {
    const remoteCount = Math.max(wsRemoteCount, peerConns.size);
    const hostConnected = role === 'host' || wsHostConnected || p2pHostConnected;
    const connected = wsConnected || peerConns.size > 0 || p2pHostConnected;
    onStatusChange?.({ connected, remoteCount, hostConnected });
  };

  // 1. BroadcastChannel (instant same-browser sync)
  const bcName = `auradeck-remote-${normalizedRoom}`;
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(bcName) : null;
  if (bc) {
    bc.onmessage = (ev) => {
      handleEnvelope(ev.data as Envelope);
      if (role === 'remote' && ev.data?.type === 'state') {
        p2pHostConnected = true;
        emitStatus();
      }
    };
  }

  // 2. Local WebSocket (LAN server when running npm run dev / npm start)
  const connectWs = () => {
    if (closed) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws?room=${encodeURIComponent(normalizedRoom)}&role=${role}`;

    try {
      ws = new WebSocket(wsUrl);
    } catch {
      return;
    }

    ws.onopen = () => {
      wsConnected = true;
      emitStatus();
      if (role === 'host' && lastStatePayload && ws?.readyState === WebSocket.OPEN) {
        const env: Envelope = { id: makeId(), type: 'state', payload: lastStatePayload };
        ws.send(JSON.stringify(env));
      }
      if (role === 'remote' && ws?.readyState === WebSocket.OPEN) {
        const env: Envelope = { id: makeId(), type: 'command', payload: { type: 'request-state' } };
        ws.send(JSON.stringify(env));
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'clients') {
          wsRemoteCount = msg.count ?? 0;
          wsHostConnected = !!msg.hostConnected;
          emitStatus();
        } else {
          handleEnvelope(msg as Envelope);
        }
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      wsConnected = false;
      wsRemoteCount = 0;
      wsHostConnected = false;
      emitStatus();
      if (!closed) {
        reconnectTimer = window.setTimeout(connectWs, 4000);
      }
    };

    ws.onerror = () => {
      ws?.close();
    };
  };

  const isLocalLanHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(window.location.hostname);

  if (isLocalLanHost) {
    connectWs();
  }

  // 3. PeerJS WebRTC P2P (works anywhere on static HTTPS hosting without a backend)
  try {
    peer = role === 'host' ? new Peer(hostPeerId) : new Peer();

    peer.on('open', () => {
      if (closed) return;
      if (role === 'remote' && peer) {
        const conn = peer.connect(hostPeerId, { reliable: true });
        conn.on('open', () => {
          peerConns.add(conn);
          p2pHostConnected = true;
          emitStatus();
          conn.send({ id: makeId(), type: 'command', payload: { type: 'request-state' } });
        });
        conn.on('data', (data) => {
          handleEnvelope(data as Envelope);
        });
        conn.on('close', () => {
          peerConns.delete(conn);
          p2pHostConnected = false;
          emitStatus();
        });
      }
    });

    if (role === 'host') {
      peer.on('connection', (conn) => {
        conn.on('open', () => {
          peerConns.add(conn);
          emitStatus();
          if (lastStatePayload) {
            conn.send({ id: makeId(), type: 'state', payload: lastStatePayload });
          }
        });
        conn.on('data', (data) => {
          handleEnvelope(data as Envelope);
        });
        conn.on('close', () => {
          peerConns.delete(conn);
          emitStatus();
        });
      });
    }

    peer.on('error', () => {
      // Silently fallback to WS / BroadcastChannel if PeerJS cloud is unreachable
    });
  } catch {
    // ignore PeerJS init errors
  }

  // Request initial state over BroadcastChannel immediately
  if (role === 'remote' && bc) {
    bc.postMessage({ id: makeId(), type: 'command', payload: { type: 'request-state' } });
  }

  const broadcastEnvelope = (env: Envelope) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(env));
    }
    for (const conn of peerConns) {
      if (conn.open) {
        try {
          conn.send(env);
        } catch {
          // ignore
        }
      }
    }
    bc?.postMessage(env);
  };

  return {
    sendState(state: RemotePlayerState) {
      lastStatePayload = state;
      broadcastEnvelope({ id: makeId(), type: 'state', payload: state });
    },
    sendCovers(covers: Record<string, string>) {
      broadcastEnvelope({ id: makeId(), type: 'covers', payload: covers });
    },
    sendCommand(cmd: RemoteCommand) {
      broadcastEnvelope({ id: makeId(), type: 'command', payload: cmd });
    },
    close() {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      ws?.close();
      for (const conn of peerConns) conn.close();
      peerConns.clear();
      peer?.destroy();
      bc?.close();
    },
  };
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
