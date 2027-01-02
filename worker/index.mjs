import {spyRequest} from './spy.mjs';
export {SpyBoard} from './spy.mjs';
export {FloorRoom} from './floor-room.mjs';

const prefix = '/api/the-floor/rooms';
const json = (body, status = 200) => Response.json(body, {
  status, headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}
});

async function handleRoom(request, env, url) {
  if (!['GET', 'POST'].includes(request.method)) return json({error: 'method'}, 405);
  const upgrade = request.headers.get('Upgrade')?.toLowerCase() === 'websocket';
  if ((request.method === 'POST' || upgrade) && request.headers.get('Origin') !== url.origin) return json({error: 'origin'}, 403);
  if (upgrade && request.method !== 'GET') return json({error: 'method'}, 405);
  if (!env.FLOOR_ROOMS) return json({error: 'unavailable'}, 503);
  if (url.pathname === prefix && request.method === 'POST') {
    const room = crypto.randomUUID();
    const token = crypto.randomUUID() + crypto.randomUUID();
    const stub = env.FLOOR_ROOMS.get(env.FLOOR_ROOMS.idFromName(room));
    const response = await stub.fetch(new Request(url.origin + '/initialize', {
      method: 'POST', body: JSON.stringify({token})
    }));
    if (!response.ok) return json({error: 'unavailable'}, 503);
    return json({room, token}, 201);
  }
  const match = url.pathname.match(/^\/api\/the-floor\/rooms\/([a-f0-9-]{36})$/);
  if (!match || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(match[1])) return json({error: 'notFound'}, 404);
  const stub = env.FLOOR_ROOMS.get(env.FLOOR_ROOMS.idFromName(match[1]));
  return stub.fetch(request);
}

const COOKIE = '__Host-site-access';
const MAX_AGE = 7 * 24 * 60 * 60;
const encoder = new TextEncoder();
// Only the login interface and its exact dependencies are public.
const PUBLIC = new Set([
  '/access/', '/access/index.html', '/access/access.css', '/access/access.mjs',
  '/access/strings.mjs', '/shared/base.css', '/shared/theme.js',
  '/shared/i18n.mjs', '/shared/strings.mjs', '/shared/mark.svg',
  '/shared/arabic.woff', '/shared/arabic-bold.woff',
]);

function finish(response, request) {
  // Rebuilding an upgrade response would drop its WebSocket.
  if (response.status === 101) return response;
  const result = new Response(response.body, response);
  result.headers.set('Cache-Control', 'private, no-store');
  result.headers.set('X-Content-Type-Options', 'nosniff');
  result.headers.set('Referrer-Policy', 'same-origin');
  result.headers.set('X-Frame-Options', 'DENY');
  const url = new URL(request.url);
  if (url.protocol === 'https:') result.headers.set('Strict-Transport-Security', 'max-age=31536000');
  const loginPage = url.pathname === '/access/' || url.pathname === '/access/index.html';
  result.headers.set('Content-Security-Policy', (loginPage ? "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; " : '') + "base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'");
  return result;
}

function redirect(location, cookie) {
  const headers = {Location: location};
  if (cookie) headers['Set-Cookie'] = cookie;
  return new Response(null, {status: 303, headers});
}

function safeNext(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\x00-\x20]/.test(value)) return '/';
  const url = new URL(value, 'https://site.invalid');
  if (url.origin !== 'https://site.invalid' || url.pathname.startsWith('//') || /^\/(?:auth|access)(?:\/|$)/.test(url.pathname)) return '/';
  return url.pathname + url.search + url.hash;
}

async function key(env) {
  return crypto.subtle.importKey('raw', encoder.encode(env.SESSION_SECRET), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign', 'verify']);
}

function payload(expiry, env) {
  // Binding the signature to the PIN revokes old sessions when the PIN changes.
  return encoder.encode(`site-access:v1:${expiry}:${env.SITE_PIN}`);
}

async function createToken(env) {
  const expiry = Math.floor(Date.now() / 1000) + MAX_AGE;
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', await key(env), payload(expiry, env)));
  return `${expiry}.${Array.from(signature, byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

async function authenticated(request, env) {
  const cookies = (request.headers.get('Cookie') || '').split(';').map(value => value.trim());
  const tokens = cookies.filter(value => value.startsWith(COOKIE + '='));
  if (tokens.length !== 1) return false;
  const match = /^(\d{10})\.([a-f0-9]{64})$/.exec(tokens[0].slice(COOKIE.length + 1));
  if (!match) return false;
  const expiry = Number(match[1]), now = Math.floor(Date.now() / 1000);
  if (expiry <= now || expiry > now + MAX_AGE + 60) return false;
  const signature = Uint8Array.from(match[2].match(/../g), byte => parseInt(byte, 16));
  return crypto.subtle.verify('HMAC', await key(env), signature, payload(expiry, env));
}

async function boundedBody(request) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 1024) { await reader.cancel(); throw new Error('Body too large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder().decode(bytes);
}

function rateLimitKey(ip) {
  if (!ip.includes(':')) return ip;
  try {
    // WHATWG parsing validates and canonicalizes IPv6, including dotted tails.
    const address = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
    const halves = address.split('::');
    const left = halves[0] ? halves[0].split(':') : [];
    const right = halves[1] ? halves[1].split(':') : [];
    const groups = halves.length === 2 ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
    return 'ipv6:' + groups.slice(0, 4).map(group => parseInt(group, 16).toString(16)).join(':') + '/64';
  } catch { return 'invalid-ip'; }
}

function loginError(request, error) {
  const limited = error === 'limited';
  const status = limited ? 429 : 401;
  const headers = limited ? {'Retry-After': '60'} : {};
  if (request.headers.get('Accept') === 'application/json') return Response.json({error}, {status, headers});
  const ar = limited ? 'محاولات كثيرة. انتظر دقيقة ثم حاول مرة أخرى.' : 'رمز الدخول غير صحيح. حاول مرة أخرى.';
  const de = limited ? 'Zu viele Versuche. Bitte warte eine Minute.' : 'Die PIN ist nicht richtig. Bitte versuche es erneut.';
  // Only fixed text is inserted here; never echo a submitted PIN or URL.
  return new Response(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>الدخول · Zugang</title><p>${ar}</p><p lang="de" dir="ltr">${de}</p><a href="/access/">العودة · Zurück</a></html>`, {status, headers: {...headers, 'Content-Type': 'text/html; charset=utf-8'}});
}

async function route(request, env) {
  const url = new URL(request.url);
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    url.protocol = 'https:';
    return new Response(null, {status: 308, headers: {Location: url.href}});
  }
  const issues = [];
  if (typeof env.SITE_PIN !== 'string' || !/^\d{6,12}$/.test(env.SITE_PIN)) {
    issues.push(env.SITE_PIN == null ? 'SITE_PIN missing' : 'SITE_PIN invalid');
  }
  if (typeof env.SESSION_SECRET !== 'string' || env.SESSION_SECRET.trim().length < 32) {
    issues.push(env.SESSION_SECRET == null ? 'SESSION_SECRET missing' : 'SESSION_SECRET invalid');
  }
  if (!env.LOGIN_RATE_LIMITER) issues.push('LOGIN_RATE_LIMITER missing');
  if (!env.ASSETS) issues.push('ASSETS missing');
  if (issues.length) {
    const details = env.ACCESS_DIAGNOSTICS === 'enabled' ? '\n' + issues.join('\n') : '';
    return new Response('Access is not configured. Zugang ist noch nicht eingerichtet. الدخول غير متاح حالياً.' + details, {status: 503});
  }
  if (url.pathname === '/auth/login' || url.pathname === '/auth/logout') {
    if (request.method !== 'POST') return new Response('Method not allowed', {status: 405, headers: {Allow: 'POST'}});
    if (request.headers.get('Origin') !== url.origin) return new Response('Forbidden', {status: 403});
    if (url.pathname === '/auth/logout') return redirect('/access/', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
    const ip = request.headers.get('CF-Connecting-IP') || 'local-development';
    const {success} = await env.LOGIN_RATE_LIMITER.limit({key: rateLimitKey(ip)});
    if (!success) return loginError(request, 'limited');
    if (request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') return new Response('Unsupported media type', {status: 415});
    let form;
    try { form = new URLSearchParams(await boundedBody(request)); }
    catch { return new Response('Request too large', {status: 413}); }
    // Compare fixed-length keyed hashes rather than comparing secret strings.
    const signingKey = await key(env);
    const expected = await crypto.subtle.sign('HMAC', signingKey, encoder.encode('pin-check:v1:' + env.SITE_PIN));
    const valid = await crypto.subtle.verify('HMAC', signingKey, expected, encoder.encode('pin-check:v1:' + (form.get('pin') || '')));
    if (!valid) return loginError(request, 'incorrect');
    const next = safeNext(form.get('next'));
    const cookie = `${COOKIE}=${await createToken(env)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`;
    if (request.headers.get('Accept') === 'application/json') return Response.json({next}, {headers: {'Set-Cookie': cookie}});
    return redirect(next, cookie);
  }
  if (url.pathname.startsWith('/api/the-floor/')) {
    if (!await authenticated(request, env)) return json({error: 'unauthorized'}, 401);
    return handleRoom(request, env, url);
  }
  if (url.pathname === '/api/codenames/spy' || url.pathname === '/api/codenames/player') {
    if (!await authenticated(request, env)) return new Response(null, {status:401});
    return spyRequest(request, env, boundedBody);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD'}});
  if (PUBLIC.has(url.pathname)) return env.ASSETS.fetch(request);
  if (url.pathname === '/access') return redirect('/access/' + url.search);
  if (!await authenticated(request, env)) return redirect('/access/?next=' + encodeURIComponent(url.pathname + url.search));
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request, env) {
    try { return finish(await route(request, env), request); }
    catch { return finish(new Response('Access temporarily unavailable. Please try again later.', {status: 503}), request); }
  },
};
