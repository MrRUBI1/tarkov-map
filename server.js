// server.js — WebSocket-сервер комнат для карты Таркова
const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json'
};

const rooms = new Map();

function genCode(){
  let code;
  do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(code));
  return code;
}

function roomBroadcast(code, obj, exceptWs){
  const room = rooms.get(code);
  if (!room) return;
  const msg = JSON.stringify(obj);
  room.clients.forEach((_, ws) => {
    if (ws !== exceptWs && ws.readyState === WebSocket.OPEN) ws.send(msg);
  });
}

function leaveRoom(ws){
  const code = ws.meta && ws.meta.code;
  if (!code) return;
  const room = rooms.get(code);
  if (!room) return;

  room.clients.delete(ws);
  room.markers.forEach((m, id) => {
    if (m.ownerId === ws.meta.id){
      room.markers.delete(id);
      roomBroadcast(code, { type: 'marker_removed', id }, ws);
    }
  });

  if (room.host === ws){
    roomBroadcast(code, { type: 'room_closed' });
    rooms.delete(code);
  } else {
    roomBroadcast(code, { type: 'peer_left', id: ws.meta.id }, ws);
  }
  ws.meta.code = null;
}

function handleClientMessage(ws, msg){
  const { type } = msg;

  if (type === 'create_room'){
    const code = genCode();
    ws.meta.code = code;
    ws.meta.isHost = true;
    ws.meta.colorIndex = 0;
    rooms.set(code, {
      host: ws,
      clients: new Map([[ws, { id: ws.meta.id, mapId: msg.mapId || 'customs', colorIndex: 0 }]]),
      markers: new Map(),
      exitMarkers: new Map(),
      mapId: msg.mapId || 'customs',
      nextColor: 1
    });
    ws.send(JSON.stringify({ type: 'room_created', code, id: ws.meta.id, mapId: msg.mapId || 'customs', colorIndex: 0 }));
    return;
  }

  if (type === 'join_room'){
    const code = String(msg.code || '');
    const room = rooms.get(code);
    if (!room){
      ws.send(JSON.stringify({ type: 'error', message: 'Комната не найдена' }));
      return;
    }
    const ci = room.nextColor++;
    ws.meta.code = code;
    ws.meta.isHost = false;
    ws.meta.colorIndex = ci;
    room.clients.set(ws, { id: ws.meta.id, mapId: room.mapId, colorIndex: ci });
    ws.send(JSON.stringify({
      type: 'room_joined',
      code,
      id: ws.meta.id,
      mapId: room.mapId,
      colorIndex: ci,
      markers: Array.from(room.markers.values()),
      exitMarkers: Array.from(room.exitMarkers.values())
    }));
    roomBroadcast(code, { type: 'peer_joined', id: ws.meta.id }, ws);
    return;
  }

  if (!ws.meta.code) return;
  const room = rooms.get(ws.meta.code);
  if (!room) return;

  if (type === 'set_map'){
    room.mapId = msg.mapId;
    room.clients.forEach((c) => { c.mapId = msg.mapId; });
    roomBroadcast(ws.meta.code, { type: 'map_changed', mapId: msg.mapId }, ws);
    return;
  }

  if (type === 'set_exits'){
    if (!ws.meta.isHost) return;
    const list = Array.isArray(msg.markers) ? msg.markers : [];
    room.exitMarkers = new Map();
    list.forEach(m => {
      if (!m || !m.id) return;
      const em = {
        id: String(m.id),
        type: m.type || 'exit_pmc',
        x: m.x, y: m.y,
        ownerId: 'system',
        title: m.title || ''
      };
      room.exitMarkers.set(em.id, em);
    });
    roomBroadcast(ws.meta.code, { type: 'exits_replaced', markers: Array.from(room.exitMarkers.values()) }, ws);
    ws.send(JSON.stringify({ type: 'exits_replaced', markers: Array.from(room.exitMarkers.values()) }));
    return;
  }

  if (type === 'add_marker'){
    const m = {
      id: 'rm' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: msg.mtype,
      x: msg.x, y: msg.y,
      ownerId: ws.meta.id,
      colorIndex: (typeof ws.meta.colorIndex === 'number') ? ws.meta.colorIndex : 0,
      color: msg.color || '',
      title: msg.title || ''
    };
    room.markers.set(m.id, m);
    roomBroadcast(ws.meta.code, { type: 'marker_added', marker: m }, ws);
    ws.send(JSON.stringify({ type: 'marker_added', marker: m }));
    return;
  }

  // рисование: сегмент/точка
  if (type === 'add_draw'){
    const seg = {
      id: 'dr' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'draw',
      x: msg.x, y: msg.y,
      x2: msg.x2, y2: msg.y2,
      ownerId: ws.meta.id,
      color: msg.color || '#ff3b3b',
      colorIndex: (typeof ws.meta.colorIndex === 'number') ? ws.meta.colorIndex : 0,
      title: ''
    };
    room.markers.set(seg.id, seg);
    roomBroadcast(ws.meta.code, { type: 'marker_added', marker: seg }, ws);
    ws.send(JSON.stringify({ type: 'marker_added', marker: seg }));
    return;
  }

  if (type === 'move_marker'){
    const m = room.markers.get(msg.id);
    if (!m) return;
    m.x = msg.x; m.y = msg.y;
    if (typeof msg.x2 === 'number'){ m.x2 = msg.x2; m.y2 = msg.y2; }
    roomBroadcast(ws.meta.code, { type: 'marker_moved', id: m.id, x: m.x, y: m.y, x2: m.x2, y2: m.y2 }, ws);
    return;
  }

  if (type === 'remove_marker'){
    if (room.exitMarkers.has(msg.id)) return;
    const m = room.markers.get(msg.id);
    if (!m) return;
    room.markers.delete(msg.id);
    roomBroadcast(ws.meta.code, { type: 'marker_removed', id: msg.id }, ws);
    ws.send(JSON.stringify({ type: 'marker_removed', id: msg.id }));
    return;
  }

  if (type === 'clear_markers'){
    room.markers.forEach((m, id) => {
      roomBroadcast(ws.meta.code, { type: 'marker_removed', id }, ws);
    });
    room.markers.clear();
    ws.send(JSON.stringify({ type: 'markers_cleared' }));
    return;
  }

  if (type === 'leave_room'){
    leaveRoom(ws);
    return;
  }
}

function createServer(){
  const srv = http.createServer((req, res) => {
    let urlPath = decodeURIComponent(req.url.split('?')[0]);
    if (urlPath === '/') urlPath = '/tarkov_map_customs.html';
    const filePath = path.join(ROOT, urlPath);
    if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }
    fs.readFile(filePath, (err, data) => {
      if (err){ res.writeHead(404); res.end('Not found'); return; }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {'Content-Type': MIME[ext] || 'application/octet-stream'});
      res.end(data);
    });
  });

  const wss = new WebSocket.Server({ server: srv });
  wss.on('connection', (ws) => {
    ws.meta = { code: null, id: 'u' + Math.random().toString(36).slice(2, 8), isHost: false, colorIndex: 0 };
    ws.on('message', (raw) => {
      let msg; try { msg = JSON.parse(raw); } catch { return; }
      handleClientMessage(ws, msg);
    });
    ws.on('close', () => leaveRoom(ws));
  });
  return srv;
}

function start(port){
  const srv = createServer();
  srv.once('error', (err) => {
    if (err.code === 'EADDRINUSE'){
      console.log('Порт ' + port + ' занят, пробую ' + (port + 1) + '...');
      start(port + 1);
    } else {
      console.error(err);
    }
  });
  srv.listen(port, () => {
    try { fs.writeFileSync(path.join(ROOT, 'port.txt'), String(port)); } catch(e){}
    console.log('Сервер запущен: http://localhost:' + port + '/tarkov_map_customs.html');
    console.log('Порт записан в port.txt');
  });
}

start(PORT);