const endpoint = '/api/the-floor/' + 'rooms';
const roomPattern = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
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
    this.revision = -1; this.lastSeen = 0; this.pending = false;
    this.anchorServer = Date.now(); this.anchorClient = performance.now();
    this.lastSample = -1; this.stopped = false;
  }
  now() { return this.anchorServer + performance.now() - this.anchorClient; }
  healthy() { return this.lastSeen > 0 && performance.now() - this.lastSeen < 2500; }
  async request(command) {
    const started = performance.now();
    const response = await fetch(endpoint + '/' + this.credentials.room, {
      method: command ? 'POST' : 'GET', cache: 'no-store',
      headers: command ? {'Content-Type': 'application/json', Authorization: 'Bearer ' + this.credentials.token} : {},
      body: command ? JSON.stringify({...command, revision: this.revision}) : undefined,
      signal: AbortSignal.timeout(4000)
    });
    if (response.status === 404 || response.status === 403) {
      this.stopped = true; this.lastSeen = 0;
      throw new Error(response.status === 404 ? 'roomExpired' : 'roomForbidden');
    }
    if (!response.ok && response.status !== 409) throw new Error('roomDisconnected');
    const packet = await response.json();
    if (!Number.isInteger(packet.revision) || !Number.isFinite(packet.serverNow)) throw new Error('roomDisconnected');
    const finished = performance.now();
    this.lastSeen = finished;
    if (started >= this.lastSample) {
      this.anchorServer = packet.serverNow + (finished - started) / 2;
      this.anchorClient = finished; this.lastSample = started;
    }
    if (packet.revision >= this.revision) {
      this.revision = packet.revision; this.onUpdate(packet.state);
    }
    this.onStatus(response.status === 409 ? 'roomConflict' : null);
  }
  async command(command) {
    if (this.pending || !this.healthy() || this.stopped) return;
    this.pending = true;
    try { await this.request(command); }
    catch (error) { this.lastSeen = 0; this.onStatus(this.stopped ? error.message : 'roomDisconnected'); }
    finally { this.pending = false; }
  }
  async poll() {
    if (this.stopped) return;
    try { await this.request(); }
    catch (error) { this.lastSeen = 0; this.onStatus(this.stopped ? error.message : 'roomDisconnected'); }
    if (!this.stopped) this.timer = setTimeout(() => this.poll(), this.healthy() ? 500 : 1500);
  }
}
