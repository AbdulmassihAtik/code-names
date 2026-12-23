const endpoint = '/api/the-floor/' + 'rooms';
const roomPattern = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const heartbeatInterval = 10000;
const ackTimeout = 4000;
const backoffSteps = [400, 800, 1500, 2000];

export function roomFromLocation(display) {
  const params = new URLSearchParams(display ? location.search : location.hash.slice(1));
  const room = params.get('room');
  if (!room) return null;
  return {room, token: display ? '' : params.get('control') || '', valid: roomPattern.test(room)};
}
export async function createRoom() {
  const response = await fetch(endpoint, {method: 'POST'});
  if (!response.ok) throw new Error('roomUnavailable');
  return response.json();
}
export function presentationURL(room) {
  const url = new URL('./display.html', location.href);
  url.search = ''; url.hash = ''; url.searchParams.set('room', room);
  return url.href;
}

export class RoomConnection {
  constructor(credentials, onUpdate, onStatus) {
    this.credentials = credentials; this.onUpdate = onUpdate; this.onStatus = onStatus;
    this.revision = -1; this.pending = false; this.stopped = false; this.synced = false;
    this.anchorServer = Date.now(); this.anchorClient = performance.now(); this.calibrated = false;
    this.ws = null; this.seq = 0; this.inflight = null; this.syncId = 0; this.syncStarted = null;
    this.reconnectTimer = null; this.heartbeatTimer = null; this.pongTimer = null; this.attempts = 0;
    this.onWake = () => this.wake();
    if (typeof window !== 'undefined') window.addEventListener('online', this.onWake);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onWake);
  }
  now() { return this.anchorServer + performance.now() - this.anchorClient; }
  healthy() { return !this.stopped && this.synced && this.ws?.readyState === WebSocket.OPEN; }
  calibrate(serverNow, started) {
    const finished = performance.now();
    if (started != null) {
      this.anchorServer = serverNow + (finished - started) / 2;
      this.anchorClient = finished; this.calibrated = true;
    } else if (!this.calibrated) {
      this.anchorServer = serverNow; this.anchorClient = finished;
    }
  }
  applySnapshot(packet, started = null, force = false) {
    if (!Number.isInteger(packet.revision) || !Number.isFinite(packet.serverNow)) return false;
    this.calibrate(packet.serverNow, started);
    this.synced = true;
    if (packet.revision > this.revision || (packet.revision === this.revision && (force || !this.pending))) {
      this.revision = packet.revision; this.onUpdate(packet.state);
    }
    return true;
  }
  clearTimers() {
    clearTimeout(this.reconnectTimer); this.reconnectTimer = null;
    clearInterval(this.heartbeatTimer); this.heartbeatTimer = null;
    clearTimeout(this.pongTimer); this.pongTimer = null;
    if (this.inflight) { clearTimeout(this.inflight.timer); this.inflight = null; }
    this.pending = false; this.syncId = 0; this.syncStarted = null;
  }
  failFatal(message, ws = this.ws) {
    this.stopped = true; this.synced = false;
    this.clearTimers();
    if (typeof window !== 'undefined') window.removeEventListener('online', this.onWake);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onWake);
    this.ws = null;
    try { ws?.close(1000); } catch {}
    this.onStatus(message);
  }
  dropSocket() {
    const ws = this.ws;
    this.ws = null; this.synced = false;
    this.clearTimers();
    try { ws?.close(); } catch {}
    if (!this.stopped) {
      this.onStatus('roomDisconnected');
      this.scheduleReconnect();
    }
  }
  scheduleReconnect() {
    if (this.stopped || this.reconnectTimer) return;
    const delay = backoffSteps[Math.min(this.attempts++, backoffSteps.length - 1)];
    this.reconnectTimer = setTimeout(() => { this.reconnectTimer = null; this.connect(); }, delay);
  }
  ping() {
    if (this.ws?.readyState !== WebSocket.OPEN || this.pongTimer) return;
    try { this.ws.send('ping'); } catch { this.dropSocket(); return; }
    this.pongTimer = setTimeout(() => { this.pongTimer = null; this.dropSocket(); }, ackTimeout);
  }
  wake() {
    if (this.stopped || (typeof document !== 'undefined' && document.hidden)) return;
    if (this.ws?.readyState === WebSocket.OPEN) this.ping();
    else if (!this.ws || this.ws.readyState >= WebSocket.CLOSING) { this.attempts = 0; this.connect(); }
  }
  connect() {
    if (this.stopped) return;
    clearTimeout(this.reconnectTimer); this.reconnectTimer = null;
    if (this.ws && this.ws.readyState < WebSocket.CLOSING) return;
    const url = new URL(endpoint + '/' + this.credentials.room, location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(url.href);
    this.ws = ws;
    ws.addEventListener('open', () => {
      if (this.ws !== ws) return;
      this.attempts = 0;
      this.syncId = ++this.seq;
      this.syncStarted = performance.now();
      try { ws.send(JSON.stringify({type: 'sync', id: this.syncId})); } catch { this.dropSocket(); return; }
      this.heartbeatTimer = setInterval(() => this.ping(), heartbeatInterval);
    });
    ws.addEventListener('message', event => {
      if (this.ws !== ws) return;
      if (this.pongTimer) { clearTimeout(this.pongTimer); this.pongTimer = null; }
      if (event.data === 'pong') return;
      let packet;
      try { packet = JSON.parse(event.data); } catch { return; }
      if (packet.type === 'error') {
        if (packet.status === 404) { this.failFatal('roomExpired', ws); return; }
        if (packet.status === 403) { this.failFatal('roomForbidden', ws); return; }
        this.dropSocket(); return;
      }
      if (packet.type === 'state') {
        const started = packet.id && packet.id === this.syncId ? this.syncStarted : null;
        if (started != null) { this.syncId = 0; this.syncStarted = null; }
        if (this.applySnapshot(packet, started)) this.onStatus(null);
        return;
      }
      if (packet.type === 'ack') {
        let started = null;
        if (this.inflight && packet.id === this.inflight.id) {
          clearTimeout(this.inflight.timer);
          started = this.inflight.started;
          this.inflight = null; this.pending = false;
        }
        if (packet.status === 403) { this.failFatal('roomForbidden', ws); return; }
        if (packet.status === 404) { this.failFatal('roomExpired', ws); return; }
        if ((packet.status === 200 || packet.status === 409) && this.applySnapshot(packet, started, true)) {
          this.onStatus(packet.status === 409 ? 'roomConflict' : null);
        } else {
          this.onStatus('roomDisconnected');
        }
      }
    });
    ws.addEventListener('close', event => {
      if (this.ws !== ws) return;
      this.ws = null; this.synced = false;
      this.clearTimers();
      if (event.code === 4004) { this.failFatal('roomExpired'); return; }
      if (event.code === 4003) { this.failFatal('roomForbidden'); return; }
      if (this.stopped) return;
      this.onStatus('roomDisconnected');
      this.scheduleReconnect();
    });
  }
  command(command) {
    if (this.pending || !this.healthy() || this.stopped) return false;
    const id = ++this.seq;
    const started = performance.now();
    this.pending = true;
    const timer = setTimeout(() => {
      if (this.inflight?.id !== id) return;
      this.inflight = null; this.pending = false;
      this.dropSocket();
    }, ackTimeout);
    this.inflight = {id, started, timer};
    try {
      this.ws.send(JSON.stringify({
        type: 'command', id, token: this.credentials.token, ...command, revision: this.revision
      }));
      return true;
    } catch {
      clearTimeout(timer); this.inflight = null; this.pending = false;
      this.dropSocket();
      return false;
    }
  }
}
