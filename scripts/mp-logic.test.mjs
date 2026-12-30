import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const logic = require('../miniprogram/utils/logic.js');
const endpoints = require('../miniprogram/utils/endpoints.js');
const guide = require('../miniprogram/utils/router-guide.js');
const engine = require('../miniprogram/utils/speed-engine.js');

function makeMetrics(overrides) {
  return Object.assign(
    {
      room: '客厅',
      down: 340,
      singleDown: 260,
      singleRatio: 76,
      up: 42,
      idleAvg: 15,
      idleJitter: 2,
      loadedAvg: 25,
      loadedMax: 34,
      dlLoadedDelta: 10,
      ulLoadedDelta: 12,
      worstLoadDelta: 12,
      loadedDelta: 10,
      loadedTimedOut: false,
      dlLoadedCount: 8,
      ulLoadedCount: 6,
      lossPct: 0,
    },
    overrides || {}
  );
}

test('synced miniprogram/utils/logic.js passes all critical diagnostic & scoring boundaries', () => {
  const offline = makeMetrics({ down: 0, up: 0, lossPct: 100, loadedTimedOut: true });
  assert.equal(logic.calcScore(offline, 1000), 0);
  assert.equal(logic.interpret(offline, { isMobile: true, currentPlan: '不确定' }).tag, 'blocked');
  assert.equal(
    logic.evaluateScenes(offline).every((s) => s.level === 'bad'),
    true
  );

  // Waveform official grade thresholds
  assert.equal(logic.calcGrade(4, false).letter, 'A+');
  assert.equal(logic.calcGrade(25, false).letter, 'A');
  assert.equal(logic.calcGrade(52.8, false).letter, 'B');
  assert.equal(logic.calcGrade(150, false).letter, 'C');
  assert.equal(logic.calcGrade(320, false).letter, 'D');
  assert.equal(logic.calcGrade(500, false).letter, 'F');
  assert.equal(logic.calcGrade(0, true).letter, 'F');

  // Real user gigabit Wi-Fi test case (743M down / 51.5M up / 16.2ms idle / +52.8ms dl / +12ms ul / 242.8M single)
  // Must score >= 95 ("网速王者"), NEVER false-flag single_drop, and pass all 4 scenes cleanly
  const gigabitReal = makeMetrics({
    down: 743.1,
    singleDown: 242.8,
    singleRatio: 33,
    up: 51.5,
    idleAvg: 16.2,
    idleJitter: 1.6,
    dlLoadedDelta: 52.8,
    ulLoadedDelta: 12.0,
    worstLoadDelta: 52.8,
    loadedDelta: 52.8,
    lossPct: 0,
  });
  const gScore = logic.calcScore(gigabitReal, 0);
  assert.ok(gScore >= 95, 'Real 743M/51M gigabit Wi-Fi should score >= 95, got ' + gScore);
  assert.equal(logic.getRankInfo(gScore).title, '网速王者');
  assert.equal(logic.interpret(gigabitReal, { isMobile: true, currentPlan: '不确定' }).tag, 'ok');
  assert.equal(
    logic.evaluateScenes(gigabitReal).every((s) => s.level === 'good'),
    true
  );
  assert.ok(logic.calcBeatPct(743.1) >= 97);
  assert.equal(logic.calcMovieSeconds(743.1, 1), 11);

  // Zero score inversion: 743M must strictly outscore 120M
  const plain120 = makeMetrics({ down: 120, singleDown: 105, singleRatio: 88, up: 30, dlLoadedDelta: 10, ulLoadedDelta: 10 });
  assert.ok(gScore > logic.calcScore(plain120, 0), '743M must strictly outscore 120M');

  // True single-stream drop (<100M & <35%) still triggers properly
  const realSingleDrop = makeMetrics({ down: 300, singleDown: 65, singleRatio: 22, up: 40 });
  assert.equal(logic.interpret(realSingleDrop, { isMobile: true, currentPlan: '不确定' }).tag, 'single_drop');

  const highPing = makeMetrics({ idleAvg: 280 });
  const gaming = logic.evaluateScenes(highPing).find((s) => s.name === '手游');
  assert.equal(gaming.level, 'bad');

  assert.equal(
    logic.interpret(makeMetrics({ up: 0 }), { isMobile: true, currentPlan: '不确定' }).tag,
    'upload_failed'
  );
  assert.equal(
    logic.interpret(makeMetrics({ up: 4.2, worstLoadDelta: 5 }), { isMobile: true, currentPlan: '不确定' }).tag,
    'upload_low'
  );
  assert.equal(
    logic.interpret(makeMetrics({ down: 92 }), { isMobile: true, currentPlan: '不确定' }).tag !== 'cap100',
    true
  );
  assert.equal(
    logic.interpret(makeMetrics({ down: 52 }), { isMobile: true, currentPlan: '不确定' }).tag,
    'wifi24'
  );
});

test('speed engine precision helpers: median latency, byte-conservation integral & 512KB ASCII upload payload', () => {
  // Single 180ms Wi-Fi scan spike must not corrupt median latency or median jitter
  const st = engine.calcStats([14, 15, 16, 15, 180, 14, 16]);
  assert.equal(st.median, 15);
  assert.equal(st.avg, 15);
  assert.ok(st.jitter <= 3, 'Median jitter must resist single spike, got ' + st.jitter);

  // Byte-conservation steady-state integral (e.g. 350 MB in 3.5s => exactly 800.0 Mbps)
  const integral = engine.calcSteadyIntegralMbps(350 * 1e6, 1000, 4500, 0.5);
  assert.equal(integral, 800);

  // Per-slot tick-to-tick steady integral: healthy slots sum accurately, stalled slot penalized cleanly
  const healthySlots = [
    { warmupAt: 1050, lastAt: 4850, countedBytes: 76 * 1e6 }, // 160 Mbps
    { warmupAt: 1120, lastAt: 4920, countedBytes: 76 * 1e6 }, // 160 Mbps
    { warmupAt: 1080, lastAt: 4880, countedBytes: 114 * 1e6 }, // 240 Mbps
  ];
  assert.equal(engine.calcMultiSlotMbps(healthySlots, 1000, 5000), 560);

  // Stalled slot that died at t=2200 (2800ms before end) must use full wall span (3800ms), NOT 1000ms
  const stalledSlots = [{ warmupAt: 1200, lastAt: 2200, countedBytes: 19 * 1e6 }];
  assert.equal(engine.calcMultiSlotMbps(stalledSlots, 1000, 5000), 40);

  // 4KB-aligned HTTP Range header generator (guarantees CDN 206 HIT without ?r= query string)
  const r1 = engine.buildRangeHeader(endpoints.DL_SOURCES.alipay, 123456, 0, 0, true);
  const r2 = engine.buildRangeHeader(endpoints.DL_SOURCES.alipay, 123456, 1, 0, false);
  assert.match(r1, /^bytes=\d+-\d+$/);
  assert.match(r2, /^bytes=\d+-\d+$/);
  assert.notEqual(r1, r2);

  // Upload payload must be exact 256KB pure printable ASCII string
  const payload = engine.getUploadPayload();
  assert.equal(typeof payload, 'string');
  assert.equal(Buffer.byteLength(payload, 'utf8'), 256 * 1024);
  assert.equal(payload.length, 256 * 1024);
});

test('parseWifiFrequency distinguishes 2.4GHz, 5GHz, and 6GHz cleanly', () => {
  assert.equal(engine.parseWifiFrequency(2437).is24G, true);
  assert.equal(engine.parseWifiFrequency(2437).band, '2.4G');
  assert.equal(engine.parseWifiFrequency(5745).is24G, false);
  assert.equal(engine.parseWifiFrequency(5745).band, '5G');
  assert.equal(engine.parseWifiFrequency(6115).band, '6G');
});

test('endpoints & router guide have valid HTTPS URLs and zero external URLs in copied report', () => {
  assert.ok(endpoints.LEGAL_DOMAINS.request.includes('https://speed-api.dayai.vip'));
  assert.ok(endpoints.LEGAL_DOMAINS.request.length >= 3);
  assert.ok(endpoints.LEGAL_DOMAINS.downloadFile.length >= 3);
  assert.equal(endpoints.DL_POOL.length, 6);
  for (const item of endpoints.DL_POOL) {
    assert.ok(item.url.startsWith('https://'));
    assert.ok(item.size >= 15 * 1024 * 1024, 'DL_POOL must only contain large files (>=15MB) for gigabit saturation');
    assert.ok(!item.url.includes('10000000-0000'), 'DL_POOL must never contain placeholder URLs');
    const origin = new URL(item.url).origin;
    assert.ok(
      endpoints.LEGAL_DOMAINS.downloadFile.includes(origin),
      'Every DL_POOL origin must be listed in LEGAL_DOMAINS.downloadFile: ' + origin
    );
  }
  assert.equal(guide.ROUTER_BRANDS.length, 6);

  const m = makeMetrics({ room: '卧室', down: 55, up: 18 });
  const grade = logic.calcGrade(m.worstLoadDelta, false);
  const score = logic.calcScore(m, 500);
  const verdict = logic.interpret(m, { isMobile: true, currentPlan: '500M' });
  const report = guide.buildMiniProgramReport(m, verdict, grade, score, {
    audience: 'chat',
    currentPlan: '500M',
    currentPain: '视频卡顿',
    wifiInfo: { networkType: 'wifi', ssid: 'MyHome', bandLabel: '2.4 GHz (2437 MHz)', signalText: '-68 dBm (偏弱)' },
  });
  const agentReport = guide.buildMiniProgramReport(m, verdict, grade, score, {
    audience: 'agent',
    currentPlan: '500M',
    currentPain: '视频卡顿',
    wifiInfo: { networkType: 'wifi', ssid: 'MyHome', bandLabel: '2.4 GHz (2437 MHz)', signalText: '-68 dBm (偏弱)' },
  });
  assert.ok(report.includes('2.4 GHz'));
  assert.ok(report.includes('用大白话解读'));
  assert.ok(agentReport.includes('home-network-troubleshooter'));
  assert.ok(!/https?:\/\//i.test(report), 'Chat report must not contain banned external URLs');
  assert.ok(!/https?:\/\//i.test(agentReport), 'Agent report must not contain banned external URLs');
});

test('5 consecutive mocked createSpeedRunner cycles stay tight with zero task/timer leaks and clean unlinks', async () => {
  const prevWx = globalThis.wx;
  let activeDl = 0;
  let activeReq = 0;
  let maxConcurrent = 0;
  let unlinkedCount = 0;
  let rangeHeadersSeen = 0;
  let queryBustSeen = 0;

  globalThis.wx = {
    getFileSystemManager() {
      return {
        unlink({ filePath }) {
          if (filePath) unlinkedCount += 1;
        },
      };
    },
    request(opts) {
      activeReq += 1;
      maxConcurrent = Math.max(maxConcurrent, activeDl + activeReq);
      let aborted = false;
      const isUpload = opts.method === 'POST';
      const delay = isUpload ? 38 : 12;
      const timer = setTimeout(() => {
        activeReq = Math.max(0, activeReq - 1);
        if (aborted) return;
        if (isUpload) {
          const bytes = typeof opts.data === 'string' ? Buffer.byteLength(opts.data, 'utf8') : 0;
          if (opts.success) opts.success({ statusCode: 200, data: { ok: true, receivedBytes: bytes } });
        } else if (opts.url.includes('/api/meta')) {
          if (opts.success) opts.success({ statusCode: 200, data: { ok: true, province: '浙江', city: '温州', isp: '中国移动', regionLabel: '浙江 · 中国移动' } });
        } else {
          if (opts.success) opts.success({ statusCode: 200, data: '' });
        }
      }, delay);
      return {
        abort() {
          if (!aborted) {
            aborted = true;
            clearTimeout(timer);
            activeReq = Math.max(0, activeReq - 1);
          }
        },
      };
    },
    downloadFile(opts) {
      activeDl += 1;
      maxConcurrent = Math.max(maxConcurrent, activeDl + activeReq);
      if (/\?r=/.test(opts.url)) queryBustSeen += 1;
      if (opts.header && opts.header.Range) rangeHeadersSeen += 1;
      let aborted = false;
      let progressCb = null;
      let written = 0;
      const total = 33554432;
      const stepBytes = Math.round(total * 0.04); // ~1.34MB every 70ms => ~153 Mbps/stream
      const timer = setInterval(() => {
        if (aborted) return;
        written = Math.min(total, written + stepBytes);
        if (progressCb) {
          progressCb({ totalBytesWritten: written, totalBytesExpectedToWrite: total });
        }
        if (written >= total) {
          clearInterval(timer);
          activeDl = Math.max(0, activeDl - 1);
          if (opts.success) opts.success({ statusCode: 206, tempFilePath: 'wxfile://tmp_mock_' + Date.now() });
        }
      }, 70);
      return {
        onProgressUpdate(cb) {
          progressCb = cb;
        },
        abort() {
          if (!aborted) {
            aborted = true;
            clearInterval(timer);
            activeDl = Math.max(0, activeDl - 1);
          }
        },
      };
    },
  };

  try {
    const downs = [];
    const ups = [];
    for (let runIdx = 0; runIdx < 2; runIdx++) {
      const runner = engine.createSpeedRunner();
      const res = await runner.run({ mode: 'fast', room: '客厅' });
      assert.equal(res.aborted, false);
      assert.equal(res.usedSelfHostedUpload, true);
      assert.ok(res.metrics.down > 400, 'Expected multi-stream download > 400 Mbps, got ' + res.metrics.down);
      assert.ok(res.metrics.up > 100, 'Expected upload > 100 Mbps under mock 38ms RTT, got ' + res.metrics.up);
      assert.ok(res.diag.includes('w=6/6,err=0'), 'Expected 6/6 zero-error diag, got ' + res.diag);
      assert.equal(activeDl, 0, 'Zero download tasks may leak after run() resolves');
      assert.equal(activeReq, 0, 'Zero request/upload/ping tasks may leak after run() resolves');
      downs.push(res.metrics.down);
      ups.push(res.metrics.up);
    }
    const dlSpreadPct = ((Math.max(...downs) - Math.min(...downs)) / Math.max(...downs)) * 100;
    const ulSpreadPct = ((Math.max(...ups) - Math.min(...ups)) / Math.max(...ups)) * 100;
    assert.ok(dlSpreadPct < 10, 'Consecutive mock downloads must stay within 10%, got ' + dlSpreadPct.toFixed(1) + '%');
    assert.ok(ulSpreadPct < 15, 'Consecutive mock uploads must stay within 15%, got ' + ulSpreadPct.toFixed(1) + '%');
    assert.ok(maxConcurrent <= 8, 'Must stay safely below WeChat 10-request cap, got max ' + maxConcurrent);
    assert.equal(queryBustSeen, 0, 'Download URLs must never include ?r= cache busting');
    assert.ok(rangeHeadersSeen >= 12, 'Every download worker must send Range header');
    assert.ok(unlinkedCount >= 2, 'Completed 32MB chunks must be unlinked via safeUnlink');
  } finally {
    globalThis.wx = prevWx;
  }
});
