#!/usr/bin/env node
// Lightweight zero-dependency speedtest upload sink, IP region lookup & anonymized percentile API.
// Runtime: Node.js 24+ (uses built-in node:http and node:sqlite).
// Strictly binds to 127.0.0.1:18890 behind Caddy HTTPS reverse proxy.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const HOST = process.env.SPEED_API_HOST || '127.0.0.1';
const PORT = Number(process.env.SPEED_API_PORT || 18890);
const DATA_DIR = process.env.SPEED_API_DATA_DIR || '/opt/speed-api/data';
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MiB hard cap per POST

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'speed.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  CREATE TABLE IF NOT EXISTS speed_samples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts INTEGER NOT NULL,
    province TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    isp TEXT NOT NULL DEFAULT '',
    down REAL NOT NULL,
    single_down REAL NOT NULL DEFAULT 0,
    up REAL NOT NULL,
    idle_avg REAL NOT NULL DEFAULT 0,
    loaded_delta REAL NOT NULL DEFAULT 0,
    score INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_samples_ts ON speed_samples(ts);
  CREATE INDEX IF NOT EXISTS idx_samples_down ON speed_samples(down);
  CREATE INDEX IF NOT EXISTS idx_samples_prov_down ON speed_samples(province, down);
`);
try {
  db.exec(`ALTER TABLE speed_samples ADD COLUMN diag TEXT NOT NULL DEFAULT ''`);
} catch {
  // Column already exists
}

const insertSampleStmt = db.prepare(`
  INSERT INTO speed_samples (ts, province, city, isp, down, single_down, up, idle_avg, loaded_delta, score, diag)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const countAllStmt = db.prepare(`SELECT COUNT(*) AS total, SUM(CASE WHEN down <= ? THEN 1 ELSE 0 END) AS below FROM speed_samples`);
const countProvStmt = db.prepare(`SELECT COUNT(*) AS total, SUM(CASE WHEN down <= ? THEN 1 ELSE 0 END) AS below FROM speed_samples WHERE province = ?`);

// Simple per-IP sliding window rate limiter
const rateBuckets = new Map();
function allowRate(ip, bucketKey, maxPerMin) {
  const now = Date.now();
  const key = bucketKey + ':' + ip;
  let rec = rateBuckets.get(key);
  if (!rec || now - rec.start >= 60000) {
    rec = { start: now, count: 1 };
    rateBuckets.set(key, rec);
    if (rateBuckets.size > 10000) {
      for (const [k, v] of rateBuckets) {
        if (now - v.start >= 60000) rateBuckets.delete(k);
      }
    }
    return true;
  }
  rec.count += 1;
  return rec.count <= maxPerMin;
}

function getClientIp(req) {
  const xri = req.headers['x-real-ip'];
  if (typeof xri === 'string' && xri.trim()) return xri.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  const raw = req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : '';
  return raw.replace(/^::ffff:/, '');
}

function normalizeIsp(raw) {
  const s = String(raw || '');
  if (/电信|Chinanet|China Telecom|CHINATELECOM/i.test(s)) return '中国电信';
  if (/联通|Unicom|CHINA169/i.test(s)) return '中国联通';
  if (/移动|移通|Mobile|CMNET|CMCC/i.test(s)) return '中国移动';
  if (/广电|Broadcast|CBN/i.test(s)) return '中国广电';
  if (/教育|CERNET/i.test(s)) return '教育网';
  if (/铁通/i.test(s)) return '中国铁通';
  const last = s.trim().split(/\s+/).pop() || '';
  return last.length <= 8 ? last : '';
}

function cleanRegionName(raw) {
  return String(raw || '')
    .replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/g, '')
    .trim()
    .slice(0, 12);
}

// In-memory LRU-like cache for IP -> region/ISP (never persisted to disk)
const metaCache = new Map();
const META_TTL_MS = 3600 * 1000;

async function lookupIpRegion(ip) {
  if (!ip || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$)/.test(ip)) {
    return { province: '', city: '', isp: '', regionLabel: '' };
  }
  const cached = metaCache.get(ip);
  if (cached && Date.now() - cached.at < META_TTL_MS) {
    return cached.data;
  }

  let data = { province: '', city: '', isp: '', regionLabel: '' };
  // Primary fast domestic lookup: pconline (GB18030 JSON, ~50ms from Beijing)
  try {
    const ctrl1 = new AbortController();
    const timer1 = setTimeout(() => ctrl1.abort(), 1400);
    try {
      const resp1 = await fetch(
        `https://whois.pconline.com.cn/ipJson.jsp?ip=${encodeURIComponent(ip)}&json=true`,
        { signal: ctrl1.signal, headers: { 'User-Agent': 'WiFiSpeedAPI/1.0' } }
      );
      if (resp1.ok) {
        const buf = await resp1.arrayBuffer();
        const text = new TextDecoder('gb18030').decode(buf).trim();
        const j = JSON.parse(text);
        const prov = cleanRegionName(j.pro || '');
        const city = cleanRegionName(j.city || '');
        const isp = normalizeIsp(j.addr || '');
        const labelParts = [];
        if (prov) labelParts.push(prov);
        else if (city) labelParts.push(city);
        if (isp) labelParts.push(isp);
        if (labelParts.length > 0) {
          data = { province: prov, city, isp, regionLabel: labelParts.join(' · ') };
        }
      }
    } finally {
      clearTimeout(timer1);
    }
  } catch {
    // Fall through to secondary lookup
  }

  // Secondary fallback: ip.useragentinfo.com
  if (!data.regionLabel) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1400);
    try {
      const resp = await fetch(
        `https://ip.useragentinfo.com/json?ip=${encodeURIComponent(ip)}`,
        { signal: ctrl.signal, headers: { 'User-Agent': 'WiFiSpeedAPI/1.0' } }
      );
      if (resp.ok) {
        const j = await resp.json();
        const prov = cleanRegionName(j.province || '');
        const city = cleanRegionName(j.city || '');
        const isp = normalizeIsp(j.isp || '');
        const labelParts = [];
        if (prov) labelParts.push(prov);
        else if (city) labelParts.push(city);
        if (isp) labelParts.push(isp);
        data = { province: prov, city, isp, regionLabel: labelParts.join(' · ') };
      }
    } catch {
      // Fallback gracefully to empty metadata without blocking speedtest
    } finally {
      clearTimeout(timer);
    }
  }

  if (metaCache.size > 5000) metaCache.clear();
  metaCache.set(ip, { at: Date.now(), data });
  return data;
}

// National fixed-broadband prior curve (anchored on MIIT/Broadband Development Alliance ~120 Mbps avg, ~35% gigabit plans)
function priorBeatPct(downMbps) {
  const d = Math.max(0, Number(downMbps) || 0);
  const anchors = [
    [0, 1],
    [15, 10],
    [35, 22],
    [60, 36],
    [100, 52],
    [150, 64],
    [220, 76],
    [300, 84],
    [450, 91],
    [600, 95],
    [750, 98],
    [900, 99],
  ];
  if (d >= 900) return 99;
  for (let i = 1; i < anchors.length; i++) {
    const [x0, y0] = anchors[i - 1];
    const [x1, y1] = anchors[i];
    if (d <= x1) {
      const t = (d - x0) / Math.max(1, x1 - x0);
      return Math.round(y0 + t * (y1 - y0));
    }
  }
  return 99;
}

function sendJson(res, statusCode, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Cache-Control',
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = urlObj.pathname;
  const method = req.method || 'GET';
  const ip = getClientIp(req);

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Cache-Control',
      'Access-Control-Max-Age': '86400',
    });
    res.end();
    return;
  }

  if (pathname === '/api/health') {
    sendJson(res, 200, { ok: true, service: 'speed-api', node: process.version, ts: Date.now() });
    return;
  }

  if (pathname === '/api/ping') {
    res.writeHead(204, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Access-Control-Allow-Origin': '*',
    });
    res.end();
    return;
  }

  if (pathname === '/api/meta' && method === 'GET') {
    if (!allowRate(ip, 'meta', 60)) {
      sendJson(res, 429, { ok: false, error: 'rate_limited' });
      return;
    }
    const info = await lookupIpRegion(ip);
    sendJson(res, 200, { ok: true, ...info });
    return;
  }

  if (pathname === '/api/upload' && method === 'POST') {
    if (!allowRate(ip, 'upload', 1200)) {
      sendJson(res, 429, { ok: false, error: 'rate_limited' });
      return;
    }
    const startedAt = process.hrtime.bigint();
    let firstChunkAt = 0n;
    let receivedBytes = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      if (firstChunkAt === 0n) firstChunkAt = process.hrtime.bigint();
      receivedBytes += chunk.length;
      if (receivedBytes > MAX_UPLOAD_BYTES) {
        aborted = true;
        sendJson(res, 413, { ok: false, error: 'payload_too_large', maxBytes: MAX_UPLOAD_BYTES });
        req.destroy();
      }
    });

    req.on('end', () => {
      if (aborted) return;
      const endedAt = process.hrtime.bigint();
      const totalMs = Number(endedAt - startedAt) / 1e6;
      const streamMs = firstChunkAt > 0n ? Number(endedAt - firstChunkAt) / 1e6 : totalMs;
      sendJson(res, 200, {
        ok: true,
        receivedBytes,
        serverElapsedMs: +Math.max(1, totalMs).toFixed(1),
        streamElapsedMs: +Math.max(1, streamMs).toFixed(1),
      });
    });

    req.on('error', () => {
      if (!res.writableEnded) res.destroy();
    });
    return;
  }

  if (pathname === '/api/report' && method === 'POST') {
    if (!allowRate(ip, 'report', 30)) {
      sendJson(res, 429, { ok: false, error: 'rate_limited' });
      return;
    }
    let raw = '';
    req.on('data', (chunk) => {
      if (raw.length < 4096) raw += chunk.toString('utf8');
    });
    req.on('end', async () => {
      try {
        const body = JSON.parse(raw || '{}');
        const down = Math.max(0, Math.min(10000, Number(body.down) || 0));
        const singleDown = Math.max(0, Math.min(10000, Number(body.singleDown) || 0));
        const up = Math.max(0, Math.min(10000, Number(body.up) || 0));
        const idleAvg = Math.max(0, Math.min(5000, Number(body.idleAvg) || 0));
        const loadedDelta = Math.max(0, Math.min(5000, Number(body.loadedDelta) || 0));
        const score = Math.max(0, Math.min(100, Math.round(Number(body.score) || 0)));
        const diag = typeof body.diag === 'string' ? body.diag.slice(0, 160) : '';

        const region = await lookupIpRegion(ip);
        if (down > 0) {
          insertSampleStmt.run(
            Date.now(),
            region.province,
            region.city,
            region.isp,
            down,
            singleDown,
            up,
            idleAvg,
            loadedDelta,
            score,
            diag
          );
        }

        // Empirical Bayes smoothing: blend national prior (weight=100) with real DB samples
        const prior = priorBeatPct(down);
        const allRow = countAllStmt.get(down);
        const total = Number(allRow.total || 0);
        const below = Number(allRow.below || 0);
        const empirical = total > 0 ? (below / total) * 100 : prior;
        const blended = Math.max(1, Math.min(99, Math.round((prior * 100 + empirical * total) / (100 + total))));

        let regionBeatPct = blended;
        let regionSampleCount = 0;
        if (region.province) {
          const pRow = countProvStmt.get(down, region.province);
          regionSampleCount = Number(pRow.total || 0);
          const pBelow = Number(pRow.below || 0);
          if (regionSampleCount > 0) {
            const pEmp = (pBelow / regionSampleCount) * 100;
            regionBeatPct = Math.max(
              1,
              Math.min(99, Math.round((prior * 60 + pEmp * regionSampleCount) / (60 + regionSampleCount)))
            );
          }
        }

        sendJson(res, 200, {
          ok: true,
          beatPct: blended,
          regionBeatPct,
          sampleCount: total,
          regionSampleCount,
          regionLabel: region.regionLabel,
          province: region.province,
          isp: region.isp,
        });
      } catch {
        sendJson(res, 400, { ok: false, error: 'invalid_json' });
      }
    });
    return;
  }

  sendJson(res, 404, { ok: false, error: 'not_found' });
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

server.listen(PORT, HOST, () => {
  console.log(`speed-api listening on http://${HOST}:${PORT}`);
});
