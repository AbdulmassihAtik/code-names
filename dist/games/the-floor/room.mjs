const endpoint = '/api/the-floor/' + 'rooms';
const roomPattern = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const activeHeartbeat = 10000;
const idleHeartbeat = 25000;
const ackTimeout = 4000;
const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
const backoffSteps = [400, 800, 1500, 3000, 6000, 12000, 20000];

export function roomFromLocation(display) {
  const params = new URLSearchParams(display ? location.search : location.hash.slice(1));
  const room = params.get('room');
  if (room === null) return null;
  return {room, token: display ? '' : params.get('control') || '', valid: roomPattern.test(room)};
}
export async function createRoom() {
  const response = await fetch(endpoint, {method: 'POST'});
  if (response.status === 401) throw new Error('roomSignIn');
  if (!response.ok) throw new Error('roomUnavailable');
  return response.json();
}
export function presentationURL(room) {
  const url = new URL('./display.html', location.href);
  url.search = ''; url.hash = ''; url.searchParams.set('room', room);
  return url.href;
}

export class RoomConnection {
  constructor(credentials, onChange) {
    this.credentials = credentials; this.onChange = onChange;
    this.revision = -1; this.pending = false; this.stopped = false; this.stopReason = null; this.synced = false;
    this.anchorServer = Date.now(); this.anchorClient = performance.now(); this.calibrated = false; this.bestRtt = Infinity;
    this.ws = null; this.seq = 0; this.inflight = null; this.syncId = 0; this.syncStarted = null;
    this.reconnectTimer = null; this.heartbeatTimer = null; this.pongTimer = null; this.attempts = 0;
    this.active = false; this.lastStatus = null;
    this.syncTimer = null;
    this.onWake = () => this.wake();
    this.onOffline = () => this.dropSocket();
    if (typeof window !== 'undefined') window.addEventListener('offline', this.onOffline);
    if (typeof window !== 'undefined') window.addEventListener('online', this.onWake);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onWake);
  }
  now() { return this.anchorServer + performance.now() - this.anchorClient; }
  healthy() { return !this.stopped && this.synced && this.ws?.readyState === WebSocket.OPEN; }
  heartbeatPeriod() { return this.active ? activeHeartbeat : idleHeartbeat; }
  setActive(active) {
    const next = Boolean(active);
    if (this.active === next) return;
    this.active = next;
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = setInterval(() => this.ping(), this.heartbeatPeriod());
    }
  }
  calibrate(serverNow, started) {
    const finished = performance.now();
    if (started != null) {
      const rtt = Math.max(0, finished - started);
      if (!this.calibrated || rtt <= this.bestRtt * 1.25 + 30) {
        this.anchorServer = serverNow + rtt / 2;
        this.anchorClient = finished;
        this.calibrated = true;
        this.bestRtt = Math.min(this.bestRtt, rtt);
      }
    } else if (!this.calibrated) {
      this.anchorServer = serverNow;
      this.anchorClient = finished;
    }
  }
  emit(update) {
    if ('status' in update) this.lastStatus = update.status;
    this.onChange(update);
  }
  applySnapshot(packet, started = null, force = false, status = null) {
    if (!Number.isInteger(packet.revision) || !Number.isFinite(packet.serverNow)) return false;
    this.calibrate(packet.serverNow, started);
    const wasSynced = this.synced;
    this.synced = true;
    this.attempts = 0;
    const shouldUpdateState = !wasSynced || packet.revision > this.revision || (packet.revision === this.revision && force);
    if (shouldUpdateState) {
      this.revision = packet.revision;
      this.emit({state: packet.state, hasState: true, status});
    } else if (status !== this.lastStatus) {
      this.emit({hasState: false, status});
    }
    return true;
  }
  clearTimers() {
    clearTimeout(this.syncTimer); this.syncTimer = null;
    clearTimeout(this.reconnectTimer); this.reconnectTimer = null;
    clearInterval(this.heartbeatTimer); this.heartbeatTimer = null;
    clearTimeout(this.pongTimer); this.pongTimer = null;
    if (this.inflight) { clearTimeout(this.inflight.timer); this.inflight = null; }
    this.pending = false; this.syncId = 0; this.syncStarted = null;
  }
  failFatal(message, ws = this.ws) {
    if (typeof window !== 'undefined') window.removeEventListener('offline', this.onOffline);
    this.stopped = true; this.stopReason = message; this.synced = false;
    this.clearTimers();
    if (typeof window !== 'undefined') window.removeEventListener('online', this.onWake);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onWake);
    this.ws = null;
    try { ws?.close(1000); } catch {}
    this.emit({hasState: false, status: message});
  }
  dropSocket() {
    const ws = this.ws;
    this.ws = null; this.synced = false;
    this.clearTimers();
    try { ws?.close(); } catch {}
    if (!this.stopped) {
      this.emit({hasState: false, status: 'roomDisconnected'});
      this.scheduleReconnect();
    }
  }
  scheduleReconnect() {
    if (this.stopped || this.reconnectTimer) return;
    if (offline()) return;
    const base = backoffSteps[Math.min(this.attempts++, backoffSteps.length - 1)];
    const delay = Math.round(base * (0.8 + Math.random() * 0.4));
    this.reconnectTimer = setTimeout(() => { this.reconnectTimer = null; this.connect(); }, delay);
  }
  ping() {
    if (this.ws?.readyState !== WebSocket.OPEN || this.pongTimer) return;
    try { this.ws.send('ping'); } catch { this.dropSocket(); return; }
    this.pongTimer = setTimeout(() => { this.pongTimer = null; this.dropSocket(); }, ackTimeout);
  }
  wake() {
    if (this.stopped || (typeof document !== 'undefined' && document.hidden)) return;
    if (offline()) {
      // A suspended browser may have missed the offline event.
      if (this.ws) this.dropSocket();
      return;
    }
    if (this.ws?.readyState === WebSocket.OPEN && !this.pending) {
      this.synced = false;
      this.emit({hasState: false, status: 'roomReconnecting'});
      this.requestSync();
      return;
    }
    // Never replay a command that might already have reached the room.
    if (this.ws) this.dropSocket();
    this.attempts = 0;
    this.connect();
  }
  requestSync() {
    // performance.now() can stop during device sleep. Require a fresh anchor.
    clearTimeout(this.pongTimer); this.pongTimer = null;
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => this.dropSocket(), ackTimeout);
    this.calibrated = false; this.bestRtt = Infinity;
    this.syncId = ++this.seq;
    this.syncStarted = performance.now();
    try { this.ws.send(JSON.stringify({type: 'sync', id: this.syncId})); }
    catch { this.dropSocket(); }
  }
  async checkAccess() {
    // Browsers conceal HTTP status on failed WebSocket handshakes.
    const attempt = this.seq;
    try {
      const response = await fetch(endpoint + '/' + this.credentials.room, {signal: AbortSignal.timeout(3000)});
      if (this.stopped || this.ws || this.seq !== attempt) return;
      if (response.status === 401) this.failFatal('roomSignIn');
      if (response.status === 404) this.failFatal('roomExpired');
    } catch { /* Network errors use the regular backoff. */ }
  }
  connect() {
    if (this.stopped) return;
    if (offline()) return;
    clearTimeout(this.reconnectTimer); this.reconnectTimer = null;
    if (this.ws && this.ws.readyState < WebSocket.CLOSING) return;
    const url = new URL(endpoint + '/' + this.credentials.room, location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(url.href);
    this.ws = ws;
    this.syncTimer = setTimeout(() => this.dropSocket(), 8000);
    ws.addEventListener('open', () => {
      if (this.ws !== ws) return;
      this.heartbeatTimer = setInterval(() => this.ping(), this.heartbeatPeriod());
      this.requestSync();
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
        if (this.syncId && started == null) return;
        if (started != null) {
          clearTimeout(this.syncTimer); this.syncTimer = null;
          this.syncId = 0; this.syncStarted = null;
        }
        this.applySnapshot(packet, started, false, null);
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
        if (packet.status === 200 || packet.status === 409) {
          if (!this.applySnapshot(packet, started, true, packet.status === 409 ? 'roomConflict' : null)) {
            this.emit({hasState: false, status: 'roomDisconnected'});
          }
        } else {
          this.emit({hasState: false, status: 'roomDisconnected'});
        }
      }
    });
    ws.addEventListener('close', async event => {
      if (this.ws !== ws) return;
      this.ws = null; this.synced = false;
      this.clearTimers();
      if (event.code === 4004) { this.failFatal('roomExpired'); return; }
      if (event.code === 4003) { this.failFatal('roomForbidden'); return; }
      if (this.stopped) return;
      this.emit({hasState: false, status: 'roomDisconnected'});
      if (this.attempts >= 1 && !offline()) await this.checkAccess();
      if (!this.ws) this.scheduleReconnect();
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
