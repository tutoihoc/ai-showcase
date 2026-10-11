#!/usr/bin/env node
'use strict';

/*
 * Serves one showcase app and keeps the place it runs on awake.
 *
 * Static part: what `serve -s <dir>` did - files from one app folder, a folder
 * answers with its index.html, and an unknown path without an extension falls
 * back to the app's index.html.
 *
 * Keep-awake part, the same rules as the STM manager's "While the manager is
 * open": every KEEPALIVE_MINUTES (15) it reaches its own address, which is how
 * a host that puts idle programs to sleep sees that this one is still in use.
 * Which address, in order:
 *
 *   1. One written down: KEEPALIVE_URL, or SPACE_HOST when the host names
 *      itself in the environment.
 *   2. The address a browser actually opened this page at, learned from the
 *      request and remembered in KEEPALIVE_STATE across restarts. It is
 *      adopted only after a request to it comes back to this very process
 *      (same random id), so a forged Host header cannot point the clock at
 *      somebody else. Three failures in a row and it is forgotten.
 *   3. This machine's loopback address.
 *
 * Node 18+, no dependencies.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = intFrom(process.env.PORT, 7860);
const HOST = process.env.HOST || '0.0.0.0';
const ROUTE = '/__keepalive';
const TIMEOUT_MS = 20_000;
const FORGET_AFTER_FAILURES = 3;
const FIRST_TICK_MS = 30_000;
const INSTANCE = crypto.randomBytes(12).toString('hex');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.onnx': 'application/octet-stream',
};

function intFrom(value, fallback) {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) ? n : fallback;
}

function log(message) {
  console.log(`[showcase] ${message}`);
}

/* ---------------------------------------------------------------- app dir */

function chooseApp() {
  const asked = process.env.SHOWCASE_APP || process.argv[2];
  if (asked) return path.resolve(__dirname, asked);
  const apps = fs.readdirSync(__dirname, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d\d-/.test(entry.name))
    .map((entry) => entry.name);
  if (apps.length === 0) return __dirname;
  return path.join(__dirname, apps[crypto.randomInt(apps.length)]);
}

const ROOT = chooseApp();

/* ------------------------------------------------------------ keep-awake */

function originOf(value) {
  if (!value) return null;
  const text = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : null;
  } catch {
    return null;
  }
}

function isLoopbackHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, '').replace(/^::ffff:/i, '').toLowerCase();
  return host === 'localhost' || host === '::1' || host === '0.0.0.0' || /^127\./.test(host);
}

function reasonFor(error) {
  if (!(error instanceof Error)) return 'unknown error';
  if (error.cause instanceof Error && error.cause.message) return error.cause.message;
  return error.message || 'unknown error';
}

class Keeper {
  constructor() {
    this.enabled = !/^(0|false|off|no)$/i.test(process.env.KEEPALIVE || '');
    this.minutes = Math.min(180, Math.max(1, intFrom(process.env.KEEPALIVE_MINUTES, 15)));
    this.configured = originOf(process.env.KEEPALIVE_URL) || originOf(process.env.SPACE_HOST);
    this.local = `http://127.0.0.1:${PORT}`;
    this.stateFile = process.env.KEEPALIVE_STATE || path.join(__dirname, '.keepalive.json');
    this.seenOrigin = this.load();
    this.timer = null;
    this.running = false;
    this.lastAt = null;
    this.reachable = null;
    this.error = null;
    this.reported = false;
    this.failures = 0;
    // An address already tried and found not to lead here, so it is not
    // re-checked on every page load.
    this.rejected = new Map();
    this.checking = new Set();
  }

  load() {
    try {
      const saved = JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
      return originOf(saved.seenOrigin);
    } catch {
      return null;
    }
  }

  remember(origin) {
    try {
      fs.writeFileSync(this.stateFile, `${JSON.stringify({ seenOrigin: origin }, null, 2)}\n`);
    } catch (error) {
      log(`could not save ${this.stateFile}: ${reasonFor(error)}`);
    }
  }

  target() {
    if (this.configured) return { origin: this.configured, source: 'configured' };
    if (this.seenOrigin) return { origin: this.seenOrigin, source: 'seen' };
    return { origin: this.local, source: 'local' };
  }

  start() {
    if (!this.enabled || this.timer) return;
    const { origin, source } = this.target();
    log(`keep-awake: reaching ${origin} (${source}) every ${this.minutes} min`);
    setTimeout(() => { void this.tick(); }, FIRST_TICK_MS).unref();
    this.timer = setInterval(() => { void this.tick(); }, this.minutes * 60_000);
  }

  state() {
    const { origin, source } = this.target();
    return {
      enabled: this.enabled,
      minutes: this.minutes,
      address: this.enabled ? origin : null,
      source,
      status: this.enabled ? (this.reachable === false ? 'unreachable' : 'holding') : 'off',
      lastAt: this.lastAt ? this.lastAt.toISOString() : null,
      error: this.error,
    };
  }

  /** Whether `origin` leads back to this process. */
  async leadsHere(origin) {
    try {
      const response = await fetch(`${origin}${ROUTE}`, {
        headers: { accept: 'application/json' },
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) return false;
      const body = await response.json().catch(() => null);
      return body?.id === INSTANCE;
    } catch {
      return false;
    }
  }

  /**
   * A browser opened this page at these addresses (the forwarded host first).
   * Nothing to learn when one is written down or already held.
   */
  seen(candidates) {
    if (!this.enabled || this.configured) return;
    const fresh = candidates.filter((origin) => origin
      && origin !== this.seenOrigin
      && !isLoopbackHost(new URL(origin).hostname)
      && !this.checking.has(origin)
      && !((this.rejected.get(origin) ?? 0) > Date.now()));
    if (fresh.length === 0) return;
    for (const origin of fresh) this.checking.add(origin);
    void (async () => {
      try {
        for (const origin of fresh) {
          if (await this.leadsHere(origin)) {
            this.seenOrigin = origin;
            this.failures = 0;
            this.reported = false;
            this.reachable = true;
            this.error = null;
            this.lastAt = new Date();
            this.remember(origin);
            log(`keep-awake: learned this page's address ${origin}`);
            return;
          }
          if (this.rejected.size > 64) this.rejected.clear();
          this.rejected.set(origin, Date.now() + this.minutes * 60_000);
        }
      } finally {
        for (const origin of fresh) this.checking.delete(origin);
      }
    })();
  }

  async tick() {
    if (!this.enabled || this.running) return;
    const { origin, source } = this.target();
    this.running = true;
    try {
      const response = await fetch(`${origin}${ROUTE}`, {
        headers: { accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      await response.arrayBuffer().catch(() => undefined);
      if (!response.ok) throw new Error(`the address answered HTTP ${response.status}`);
      this.settle(origin, source, true, null);
    } catch (error) {
      this.settle(origin, source, false, reasonFor(error));
    } finally {
      this.running = false;
    }
  }

  settle(origin, source, reachable, error) {
    const was = this.reachable;
    this.lastAt = new Date();
    this.reachable = reachable;
    this.error = error;
    this.failures = reachable ? 0 : this.failures + 1;
    if (!reachable && !this.reported) {
      this.reported = true;
      log(`keep-awake: could not reach ${origin}: ${error}`);
    } else if (reachable && was === false) {
      this.reported = false;
      log(`keep-awake: can reach ${origin} again`);
    } else if (reachable && was === null) {
      log(`keep-awake: holding ${origin}`);
    }
    if (source === 'seen' && this.failures >= FORGET_AFTER_FAILURES) {
      this.seenOrigin = null;
      this.failures = 0;
      this.reachable = null;
      this.error = null;
      this.reported = false;
      this.remember(null);
      log(`keep-awake: ${origin} has not answered for a while; back to ${this.local}`);
    }
  }
}

const keeper = new Keeper();

function firstValue(value) {
  const text = Array.isArray(value) ? value[0] : value;
  return text ? String(text).split(',')[0].trim() : '';
}

/** The addresses a browser may have used for this request, best guess first. */
function requestOrigins(request) {
  const proto = firstValue(request.headers['x-forwarded-proto']).toLowerCase();
  const schemes = proto === 'http' || proto === 'https' ? [proto] : ['https', 'http'];
  const hosts = [firstValue(request.headers['x-forwarded-host']), firstValue(request.headers.host)].filter(Boolean);
  const out = [];
  for (const host of new Set(hosts)) {
    for (const scheme of schemes) {
      const origin = originOf(`${scheme}://${host}`);
      if (origin && !out.includes(origin)) out.push(origin);
    }
  }
  return out;
}

/* ---------------------------------------------------------------- server */

function send(response, status, headers, body, head) {
  response.writeHead(status, headers);
  response.end(head ? undefined : body);
}

function resolveFile(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (decoded.includes('\0')) return null;
  const file = path.resolve(ROOT, `.${path.posix.normalize(`/${decoded}`)}`);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return null;
  return file;
}

function statOf(file) {
  try { return fs.statSync(file); } catch { return null; }
}

function serveFile(response, file, stat, head) {
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const html = type.startsWith('text/html');
  response.writeHead(200, {
    'content-type': type,
    'content-length': stat.size,
    'cache-control': html ? 'no-cache' : 'public, max-age=3600',
    'x-content-type-options': 'nosniff',
  });
  if (head) { response.end(); return; }
  fs.createReadStream(file).on('error', () => response.destroy()).pipe(response);
}

const server = http.createServer((request, response) => {
  const head = request.method === 'HEAD';
  if (request.method !== 'GET' && !head) {
    send(response, 405, { allow: 'GET, HEAD' }, '', head);
    return;
  }
  let pathname;
  try { pathname = new URL(request.url || '/', 'http://x').pathname; } catch { pathname = '/'; }

  if (pathname === ROUTE) {
    const body = JSON.stringify({ ok: true, id: INSTANCE, keepAwake: keeper.state() });
    send(response, 200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, body, head);
    return;
  }

  let file = resolveFile(pathname);
  if (!file) { send(response, 400, { 'content-type': 'text/plain' }, 'Bad request', head); return; }
  let stat = statOf(file);
  if (stat?.isDirectory()) {
    file = path.join(file, 'index.html');
    stat = statOf(file);
  }
  if (!stat?.isFile()) {
    if (path.extname(pathname)) { send(response, 404, { 'content-type': 'text/plain' }, 'Not found', head); return; }
    file = path.join(ROOT, 'index.html');
    stat = statOf(file);
    if (!stat?.isFile()) { send(response, 404, { 'content-type': 'text/plain' }, 'Not found', head); return; }
  }
  // A page a browser opened is what teaches the address, the way the STM
  // console does; assets and the keep-awake route itself do not.
  if (file.endsWith('.html')) keeper.seen(requestOrigins(request));
  serveFile(response, file, stat, head);
});

server.listen(PORT, HOST, () => {
  log(`serving ${path.relative(__dirname, ROOT) || '.'} on http://${HOST}:${PORT}`);
  keeper.start();
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => { server.close(); process.exit(0); });
}
