const { app, BrowserWindow } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { WebSocketServer, WebSocket } = require('ws');

const DIST_DIR = path.join(__dirname, '..', 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function getLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        if (net.address.startsWith('192.168.') || net.address.startsWith('10.')) {
          return net.address;
        }
        candidates.push(net.address);
      }
    }
  }
  return candidates[0] || 'localhost';
}

function startEmbeddedServer() {
  return new Promise((resolve, reject) => {
    let boundPort = 4173;

    const server = http.createServer((req, res) => {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

      if (url.pathname === '/api/network-info') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ip: getLanIp(), port: boundPort }));
        return;
      }

      let filePath = path.join(DIST_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    const wss = new WebSocketServer({ noServer: true });
    const rooms = new Map();

    function getRoom(roomId) {
      let room = rooms.get(roomId);
      if (!room) {
        room = { host: null, remotes: new Set(), lastState: null };
        rooms.set(roomId, room);
      }
      return room;
    }

    function notifyClients(roomId) {
      const room = rooms.get(roomId);
      if (!room) return;
      const msg = JSON.stringify({
        type: 'clients',
        count: room.remotes.size,
        hostConnected: !!room.host && room.host.readyState === WebSocket.OPEN,
      });
      if (room.host && room.host.readyState === WebSocket.OPEN) room.host.send(msg);
      for (const r of room.remotes) {
        if (r.readyState === WebSocket.OPEN) r.send(msg);
      }
    }

    server.on('upgrade', (req, socket, head) => {
      if (!req.url || !req.url.startsWith('/ws')) return;
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    });

    wss.on('connection', (ws, req) => {
      const url = new URL(req.url || '/ws', 'http://localhost');
      const roomId = (url.searchParams.get('room') || 'DEFAULT').toUpperCase();
      const role = url.searchParams.get('role') || 'remote';
      const room = getRoom(roomId);

      if (role === 'host') {
        room.host = ws;
      } else {
        room.remotes.add(ws);
        if (room.lastState) ws.send(room.lastState);
      }
      notifyClients(roomId);

      ws.on('message', (data) => {
        const text = data.toString();
        try {
          const parsed = JSON.parse(text);
          if (role === 'host' && (parsed.type === 'state' || parsed.type === 'covers')) {
            if (parsed.type === 'state') room.lastState = text;
            for (const r of room.remotes) {
              if (r.readyState === WebSocket.OPEN) r.send(text);
            }
          } else if (role === 'remote' && parsed.type === 'command') {
            if (room.host && room.host.readyState === WebSocket.OPEN) {
              room.host.send(text);
            }
          }
        } catch {
          // ignore
        }
      });

      ws.on('close', () => {
        if (role === 'host' && room.host === ws) room.host = null;
        else room.remotes.delete(ws);
        notifyClients(roomId);
        if (!room.host && room.remotes.size === 0) rooms.delete(roomId);
      });
    });

    const listenOn = (port) => {
      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE' && port !== 0) {
          listenOn(0);
        } else {
          reject(err);
        }
      });
      server.listen(port, '0.0.0.0', () => {
        const addr = server.address();
        boundPort = typeof addr === 'object' && addr ? addr.port : port;
        resolve({ server, port: boundPort });
      });
    };

    listenOn(4173);
  });
}

let mainWindow = null;
let embeddedServer = null;

async function createWindow() {
  const { server, port } = await startEmbeddedServer();
  embeddedServer = server;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: 'AuraDeck — 線上本地音樂播放器',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#0e1118',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (embeddedServer) {
    embeddedServer.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
