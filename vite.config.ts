import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import os from 'node:os';
import { WebSocketServer, WebSocket } from 'ws';

function getLanIp(): string {
  const nets = os.networkInterfaces();
  const candidates: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        // Prefer typical LAN subnets
        if (net.address.startsWith('192.168.') || net.address.startsWith('10.')) {
          return net.address;
        }
        candidates.push(net.address);
      }
    }
  }
  return candidates[0] ?? 'localhost';
}

function remoteSyncPlugin(): Plugin {
  return {
    name: 'auradeck-remote-sync',
    configureServer(server) {
      // Network info endpoint so the frontend knows its LAN IP for QR code pairing
      server.middlewares.use('/api/network-info', (_req, res) => {
        const address = server.httpServer?.address();
        const port = typeof address === 'object' && address ? address.port : 5173;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            ip: getLanIp(),
            port,
          })
        );
      });

      const httpServer = server.httpServer;
      if (!httpServer) return;

      const wss = new WebSocketServer({ noServer: true });
      const rooms = new Map<
        string,
        { host: WebSocket | null; remotes: Set<WebSocket>; lastState: string | null }
      >();

      const getRoom = (roomId: string) => {
        let room = rooms.get(roomId);
        if (!room) {
          room = { host: null, remotes: new Set(), lastState: null };
          rooms.set(roomId, room);
        }
        return room;
      };

      const notifyClientCount = (roomId: string) => {
        const room = rooms.get(roomId);
        if (!room) return;
        const msg = JSON.stringify({
          type: 'clients',
          count: room.remotes.size,
          hostConnected: !!room.host && room.host.readyState === WebSocket.OPEN,
        });
        if (room.host && room.host.readyState === WebSocket.OPEN) {
          room.host.send(msg);
        }
        for (const r of room.remotes) {
          if (r.readyState === WebSocket.OPEN) {
            r.send(msg);
          }
        }
      };

      httpServer.on('upgrade', (req, socket, head) => {
        if (!req.url?.startsWith('/ws')) return;
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      });

      wss.on('connection', (ws, req) => {
        const url = new URL(req.url ?? '/ws', 'http://localhost');
        const roomId = (url.searchParams.get('room') || 'default').toUpperCase();
        const role = url.searchParams.get('role') || 'remote';
        const room = getRoom(roomId);

        if (role === 'host') {
          room.host = ws;
        } else {
          room.remotes.add(ws);
          if (room.lastState) {
            ws.send(room.lastState);
          }
        }
        notifyClientCount(roomId);

        ws.on('message', (data) => {
          const text = data.toString();
          try {
            const parsed = JSON.parse(text);
            if (role === 'host' && (parsed.type === 'state' || parsed.type === 'covers')) {
              if (parsed.type === 'state') room.lastState = text;
              for (const r of room.remotes) {
                if (r.readyState === WebSocket.OPEN) {
                  r.send(text);
                }
              }
            } else if (role === 'remote' && parsed.type === 'command') {
              if (room.host && room.host.readyState === WebSocket.OPEN) {
                room.host.send(text);
              }
            }
          } catch {
            // ignore invalid JSON
          }
        });

        ws.on('close', () => {
          if (role === 'host' && room.host === ws) {
            room.host = null;
          } else {
            room.remotes.delete(ws);
          }
          notifyClientCount(roomId);
          if (!room.host && room.remotes.size === 0) {
            rooms.delete(roomId);
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), remoteSyncPlugin()],
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  server: {
    host: true,
    port: 5173,
  },
});
