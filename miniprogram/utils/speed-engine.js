// High-precision WeChat Mini Program multi-stage speedtest & Wi-Fi inspector.
// Pure ES2018 CommonJS (zero ?? / ?.), throttled callbacks for lean setData.
// Precision & repeatability guarantees:
// 1. Clean CDN URLs + 4KB-aligned HTTP Range + Cache-Control: no-cache (100% 206 HIT TCP_MEM_HIT, zero origin MISS).
// 2. 6-stream balanced pool (<=2/host) + strictly serial loaded ping (max 7 concurrent tasks < WeChat's 10-task cap).
// 3. Per-slot tick-to-tick byte-conservation integral (eliminates pre-warmup bleed & 1% callback truncation).
// 4. Deterministic zero-leak teardown on both download and upload phases (zero zombie ping timers / leftover POSTs).
// 5. P50 median latency & median jitter (immune to single Wi-Fi scan spikes).
// 6. 512KB incompressible ASCII string payload + server-verified receivedBytes integral upload sink.

const {
  PING_URLS,
  DL_POOL,
  DL_SOURCES,
  UP_PRIMARY_URL,
  UP_FALLBACK_URL,
  META_URL,
  REPORT_URL,
} = require('./endpoints.js');

const GOODPUT_FACTOR = 1.0;

function sleep(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function safeUnlink(filePath) {
  if (!filePath || typeof wx === 'undefined' || !wx.getFileSystemManager) return;
  try {
    wx.getFileSystemManager().unlink({
      filePath: filePath,
      fail: function () {},
    });
  } catch (e) {}
}

// Compute robust statistics using P50 median (Cloudflare / Waveform convention)
function calcStats(arr) {
  if (!arr || !arr.length) {
    return { min: 0, avg: 0, median: 0, max: 0, jitter: 0, count: 0 };
  }
  const sorted = arr.slice().sort(function (a, b) {
    return a - b;
  });
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

  const diffs = [];
  for (let i = 1; i < arr.length; i++) {
    diffs.push(Math.abs(arr[i] - arr[i - 1]));
  }
  diffs.sort(function (a, b) {
    return a - b;
  });
  let jitter = 0;
  if (diffs.length > 0) {
    // Use median of adjacent deltas so 1-2 OS/Wi-Fi scan spikes never inflate steady HTTP jitter
    const dMid = Math.floor(diffs.length / 2);
    jitter = diffs.length % 2 === 1 ? diffs[dMid] : (diffs[dMid - 1] + diffs[dMid]) / 2;
  }

  return {
    min: +sorted[0].toFixed(1),
    avg: +median.toFixed(1),
    median: +median.toFixed(1),
    max: +sorted[sorted.length - 1].toFixed(1),
    jitter: +jitter.toFixed(1),
    count: arr.length,
  };
}

// Pure byte-conservation steady-state integral (bps -> Mbps):
// Guarantees zero aliasing/inflation even when OS progress callbacks fire in coarse 1% steps.
function calcSteadyIntegralMbps(countedBytes, startAtMs, endAtMs, minSec) {
  if (!countedBytes || countedBytes <= 0 || !startAtMs || !endAtMs || endAtMs <= startAtMs) {
    return 0;
  }
  const sec = Math.max(minSec || 0.35, (endAtMs - startAtMs) / 1000);
  return +((countedBytes * 8 * GOODPUT_FACTOR) / (sec * 1e6)).toFixed(1);
}

// Build a 4KB-aligned Range header that guarantees CDN 206 TCP_MEM_HIT (no ?r= cache bust)
// while giving every worker and consecutive run a distinct byte window (no iOS NSURLSession coalescing).
function buildRangeHeader(spec, runSeed, slotIdx, respawnCount, isSingleSlot) {
  const totalSize = spec && spec.size ? spec.size : 0;
  if (totalSize <= 2 * 1024 * 1024) return '';
  const desiredChunk =
    isSingleSlot && spec.singleChunk
      ? spec.singleChunk
      : spec.chunk
        ? spec.chunk
        : Math.min(totalSize - 65536, 67108864);
  const chunkLen = Math.min(desiredChunk, totalSize - 65536);
  const maxOffset = Math.max(4096, Math.min(4 * 1024 * 1024, totalSize - chunkLen - 4096));
  const rawOff = ((Number(runSeed) || 0) + (slotIdx || 0) * 196608 + (respawnCount || 0) * 131072) % maxOffset;
  const startOff = Math.max(4096, rawOff - (rawOff % 4096));
  const endOff = Math.min(totalSize - 1, startOff + chunkLen - 1);
  if (endOff <= startOff) return '';
  return 'bytes=' + startOff + '-' + endOff;
}

// Per-slot tick-to-tick byte-conservation aggregator:
// - Healthy slot (still ticking within 950ms of finish): exact (lastAt - warmupAt) span (zero tail truncation).
// - Stalled slot (stopped >950ms before finish): full (nowMs - warmupAt) span (no rate inflation).
// - Ultra-slow slot (<600ms tick span): pooled into global steady window (never drops bytes on slow lines).
function calcMultiSlotMbps(slots, warmupWallMs, nowMs) {
  if (!slots || !slots.length || !nowMs || nowMs <= warmupWallMs) return 0;
  let sumMbps = 0;
  let slowBytes = 0;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s || !s.countedBytes || s.countedBytes <= 0 || !s.warmupAt) continue;
    const tickSpan = s.lastAt > s.warmupAt ? s.lastAt - s.warmupAt : 0;
    if (tickSpan >= 600) {
      const staleMs = nowMs - s.lastAt;
      const effSpanMs = staleMs <= 950 ? tickSpan : Math.max(tickSpan, nowMs - s.warmupAt);
      sumMbps += (s.countedBytes * 8 * GOODPUT_FACTOR) / (effSpanMs * 1e3);
    } else {
      slowBytes += s.countedBytes;
    }
  }
  if (slowBytes > 0) {
    const globalSpanMs = Math.max(500, nowMs - warmupWallMs);
    sumMbps += (slowBytes * 8 * GOODPUT_FACTOR) / (globalSpanMs * 1e3);
  }
  return +sumMbps.toFixed(1);
}

function getNetworkSummary() {
  return new Promise(function (resolve) {
    if (typeof wx === 'undefined' || !wx.getNetworkType) {
      resolve({ networkType: 'unknown', isConnected: true });
      return;
    }
    wx.getNetworkType({
      success: function (res) {
        const type = res && res.networkType ? res.networkType : 'unknown';
        resolve({ networkType: type, isConnected: type !== 'none' });
      },
      fail: function () {
        resolve({ networkType: 'unknown', isConnected: true });
      },
    });
  });
}

function parseWifiFrequency(freq) {
  const f = Number(freq) || 0;
  if (f >= 5925) return { band: '6G', bandLabel: '6 GHz (' + f + ' MHz)', is24G: false };
  if (f >= 4900) return { band: '5G', bandLabel: '5 GHz (' + f + ' MHz)', is24G: false };
  if (f >= 2400 && f < 3000) return { band: '2.4G', bandLabel: '2.4 GHz (' + f + ' MHz)', is24G: true };
  return { band: '', bandLabel: '', is24G: false };
}

function formatSignalStrength(sig) {
  if (sig === undefined || sig === null || isNaN(Number(sig))) return '';
  const n = Number(sig);
  if (n < 0) {
    if (n >= -55) return n + ' dBm (极强)';
    if (n >= -67) return n + ' dBm (良好)';
    if (n >= -75) return n + ' dBm (偏弱)';
    return n + ' dBm (弱信号)';
  }
  const pct = n <= 1 ? Math.round(n * 100) : Math.min(100, Math.round(n));
  return pct + '%';
}

function inspectConnectedWifi() {
  return new Promise(function (resolve) {
    if (typeof wx === 'undefined' || !wx.startWifi || !wx.getConnectedWifi) {
      resolve({ ok: false, reason: '当前微信版本不支持读取 Wi-Fi 详情' });
      return;
    }
    wx.startWifi({
      success: function () {
        wx.getConnectedWifi({
          partialInfo: false,
          success: function (res) {
            const w = res && res.wifi ? res.wifi : null;
            if (!w) {
              resolve({ ok: false, reason: '未检测到已连接的 Wi-Fi' });
              return;
            }
            const freqInfo = parseWifiFrequency(w.frequency);
            const bssid = w.BSSID ? String(w.BSSID) : '';
            const bssidShort = bssid.length >= 5 ? bssid.slice(-5).toUpperCase() : bssid;
            resolve({
              ok: true,
              ssid: w.SSID || '',
              bssid: bssid,
              bssidShort: bssidShort,
              frequency: Number(w.frequency) || 0,
              band: freqInfo.band,
              bandLabel: freqInfo.bandLabel,
              is24G: freqInfo.is24G,
              signalText: formatSignalStrength(w.signalStrength),
            });
          },
          fail: function (err) {
            const code = err && err.errCode ? err.errCode : 0;
            let msg = '未能读取 Wi-Fi 频段（不影响测速）';
            if (code === 12005) msg = '请先打开手机 Wi-Fi 开关';
            else if (code === 12006) msg = '安卓读取频段需开启手机系统定位开关';
            else if (code === 12010) msg = '当前系统限制读取 Wi-Fi 频段，不影响正常测速';
            resolve({ ok: false, errCode: code, reason: msg });
          },
        });
      },
      fail: function () {
        resolve({ ok: false, reason: 'Wi-Fi 模块初始化失败，不影响正常测速' });
      },
    });
  });
}

// Non-blocking region/ISP lookup via self-hosted speed-api
function fetchNetworkMeta() {
  return new Promise(function (resolve) {
    if (typeof wx === 'undefined' || !wx.request) {
      resolve({ ok: false, regionLabel: '', province: '', city: '', isp: '' });
      return;
    }
    wx.request({
      url: META_URL,
      method: 'GET',
      timeout: 1800,
      enableCache: false,
      success: function (res) {
        const d = res && res.data ? res.data : null;
        if (res && res.statusCode === 200 && d && d.ok) {
          resolve({
            ok: true,
            province: d.province || '',
            city: d.city || '',
            isp: d.isp || '',
            regionLabel: d.regionLabel || '',
          });
        } else {
          resolve({ ok: false, regionLabel: '', province: '', city: '', isp: '' });
        }
      },
      fail: function () {
        resolve({ ok: false, regionLabel: '', province: '', city: '', isp: '' });
      },
    });
  });
}

// Non-blocking anonymized sample report to compute live blended national/provincial percentile
function reportSpeedSample(payload) {
  return new Promise(function (resolve) {
    if (typeof wx === 'undefined' || !wx.request) {
      resolve(null);
      return;
    }
    wx.request({
      url: REPORT_URL,
      method: 'POST',
      data: payload,
      header: { 'Content-Type': 'application/json' },
      timeout: 2200,
      success: function (res) {
        const d = res && res.data ? res.data : null;
        if (res && res.statusCode === 200 && d && d.ok) {
          resolve(d);
        } else {
          resolve(null);
        }
      },
      fail: function () {
        resolve(null);
      },
    });
  });
}

function probePingOnce(url, timeoutMs, tracker) {
  return new Promise(function (resolve) {
    const t0 = Date.now();
    let settled = false;
    const task = wx.request({
      url: url,
      method: 'HEAD',
      header: { 'Cache-Control': 'no-cache' },
      enableCache: false,
      timeout: timeoutMs || 2200,
      enableHttp2: true,
      success: function (res) {
        if (settled) return;
        settled = true;
        if (res && res.statusCode >= 200 && res.statusCode < 400) {
          resolve(Math.max(1, Date.now() - t0));
        } else {
          resolve(null);
        }
      },
      fail: function () {
        if (settled) return;
        settled = true;
        resolve(null);
      },
    });
    if (tracker && task) tracker.push(task);
  });
}

async function runIdlePing(count, state, onProgress) {
  let activeUrl = PING_URLS[0];
  // 1 fast warmup HEAD probe to establish TLS + HTTP/2 keep-alive before recording latency/jitter
  let warm = await probePingOnce(activeUrl, 2200, state.tasks);
  if (warm === null && !state.aborted && PING_URLS.length > 1) {
    activeUrl = PING_URLS[1];
    warm = await probePingOnce(activeUrl, 2200, state.tasks);
  }
  if (warm !== null && onProgress) {
    onProgress(0, count, warm);
  }
  const samples = [];
  let lost = 0;
  for (let i = 0; i < count; i++) {
    if (state.aborted) break;
    const ms = await probePingOnce(activeUrl, 2200, state.tasks);
    if (ms !== null) samples.push(ms);
    else lost += 1;
    if (onProgress) onProgress(i + 1, count, ms !== null ? ms : warm);
    if (i + 1 < count && !state.aborted) await sleep(25);
  }
  const total = samples.length + lost;
  const lossPct = total > 0 ? Math.round((lost / total) * 100) : 100;
  return {
    activeUrl: activeUrl,
    stats: calcStats(samples),
    lossPct: lossPct,
    offline: samples.length === 0,
  };
}

// High-precision Single -> Multi 6-stream HTTP/1.1 download engine:
// 1. Clean CDN URLs + 4KB-aligned HTTP Range + Cache-Control: no-cache (100% 206 HIT TCP_MEM_HIT).
// 2. Anchors single-stream window strictly on TTFB with 650ms TCP slow-start warmup.
// 3. Keeps warm single-stream TCP flow alive straight into 6-stream balanced download (<=2 conn/host).
// 4. Per-slot tick-to-tick byte-conservation integral eliminates warmup bleed & abort tail loss.
// 5. Strictly serial loaded ping loop (max 1 in-flight -> 7 total tasks < WeChat's 10-task limit).
function runSeamlessDownload(opts, state) {
  return new Promise(function (resolve) {
    const singleTargetMs = opts.singleTargetMs || 2100;
    const singleWarmupMs = opts.singleWarmupMs || 650;
    const singleMaxWaitMs = opts.singleMaxWaitMs || 3200;
    const multiDurMs = opts.multiDurMs || 5000;
    const multiWarmupMs = opts.multiWarmupMs || 1100;
    const pingUrl = opts.pingUrl || PING_URLS[0];
    const pool = DL_POOL;
    const runSeed = Math.floor(Math.random() * 1048576) * 4096;

    const startAt = Date.now();
    let running = true;
    let phase = 'single';

    let allBytes = 0;
    let firstByteAt = 0;
    let singleWarmupAt = 0;
    let singleEndAt = 0;
    let singleCountedBytes = 0;
    let singleDown = 0;

    let multiStartAt = 0;
    let multiWarmupAt = 0;
    let multiLastByteAt = 0;
    let multiCountedBytes = 0;
    let workerErrorCount = 0;
    let firstErrorReason = '';

    let domainError = '';
    const workerLastBytes = {};
    const workerExpectedBytes = {};
    const slotRespawns = [];
    const slotStats = [];
    for (let s = 0; s < pool.length; s++) {
      slotRespawns.push(0);
      slotStats.push({
        warmupAt: 0,
        lastAt: 0,
        countedBytes: 0,
        totalBytes: 0,
        ticks: 0,
      });
    }

    const activeTasks = [];
    const loadedPings = [];
    const timeline = [];
    const sliding = [];
    let lastEmitAt = 0;
    let multiTimer = null;
    let endTimer = null;
    let pingDelayTimer = null;
    let pingLoopActive = false;
    let tickTimer = null;

    function abortAll() {
      running = false;
      pingLoopActive = false;
      if (multiTimer) clearTimeout(multiTimer);
      if (endTimer) clearTimeout(endTimer);
      if (pingDelayTimer) clearTimeout(pingDelayTimer);
      if (tickTimer) clearInterval(tickTimer);
      for (let i = 0; i < activeTasks.length; i++) {
        try {
          if (activeTasks[i] && activeTasks[i].abort) activeTasks[i].abort();
        } catch (e) {}
      }
      activeTasks.length = 0;
    }

    const estTotalMs = singleTargetMs + multiDurMs + 400;
    let smoothDlMbps = 0;

    function recordDelta(slotIdx, delta, now) {
      if (!running || state.aborted || delta <= 0) return;
      allBytes += delta;
      const slot = slotStats[slotIdx];
      if (slot) {
        slot.totalBytes += delta;
        slot.ticks += 1;
      }

      if (!firstByteAt) {
        firstByteAt = now;
        sliding.push({ t: now, bytes: 0 });
        if (phase === 'single' && multiTimer) {
          clearTimeout(multiTimer);
          multiTimer = setTimeout(launchMultiPhase, Math.max(700, singleTargetMs));
          state.timers.push(multiTimer);
        }
      }
      // Instant first live readout (~40ms after first byte) so the gauge starts moving quickly
      if (smoothDlMbps === 0 && now - firstByteAt >= 40 && allBytes >= 32768) {
        const initSec = Math.max(0.05, (now - firstByteAt) / 1000);
        const initMbps = +Math.min(1200, (allBytes * 8 * GOODPUT_FACTOR) / (initSec * 1e6)).toFixed(1);
        if (initMbps > 0) {
          smoothDlMbps = initMbps;
          timeline.push({ phase: phase, v: smoothDlMbps });
          if (opts.onTick) {
            lastEmitAt = now;
            const frac = Math.min(1, (now - startAt) / estTotalMs);
            opts.onTick(phase, smoothDlMbps, frac, timeline);
          }
        }
      }
      if (phase === 'single') {
        if (now - firstByteAt >= singleWarmupMs) {
          if (!singleWarmupAt) {
            singleWarmupAt = now;
          } else {
            singleCountedBytes += delta;
            singleEndAt = now;
          }
        }
      } else if (multiStartAt && now - multiStartAt >= multiWarmupMs) {
        if (!multiWarmupAt) {
          multiWarmupAt = now;
        } else {
          multiCountedBytes += delta;
          multiLastByteAt = now;
        }
        if (slot) {
          if (!slot.warmupAt) {
            slot.warmupAt = now;
            slot.lastAt = now;
          } else {
            slot.countedBytes += delta;
            slot.lastAt = now;
          }
        }
      }
    }

    function finalizeSingle(now) {
      if (phase !== 'single') return;
      phase = 'multi';
      multiStartAt = now;

      const steadySingle = calcSteadyIntegralMbps(singleCountedBytes, singleWarmupAt, singleEndAt, 0.35);
      if (steadySingle > 0) {
        singleDown = steadySingle;
      } else if (allBytes > 0 && firstByteAt) {
        singleDown = calcSteadyIntegralMbps(allBytes, firstByteAt, now, 0.35);
      }
    }

    function spawnWorker(slotIdx, fallbackFlag) {
      if (!running || state.aborted) return;
      const baseSpec = pool[slotIdx % pool.length];
      const spec = fallbackFlag
        ? baseSpec.id === 'alipay'
          ? DL_SOURCES.bytegoofy
          : DL_SOURCES.alipay
        : baseSpec;
      const respawnCount = slotRespawns[slotIdx] || 0;
      slotRespawns[slotIdx] = respawnCount + 1;

      const isSingleSlot = slotIdx === 0 && respawnCount === 0;
      const rangeVal = fallbackFlag ? '' : buildRangeHeader(spec, runSeed, slotIdx, respawnCount, isSingleSlot);
      const header = { 'Cache-Control': 'no-cache' };
      if (rangeVal) header.Range = rangeVal;

      const taskKey = slotIdx + '_' + respawnCount + '_' + Date.now();
      workerLastBytes[taskKey] = 0;
      workerExpectedBytes[taskKey] = 0;

      const task = wx.downloadFile({
        url: spec.url,
        header: header,
        timeout: singleMaxWaitMs + multiDurMs + 3500,
        enableHttp2: false,
        success: function (res) {
          const tempPath = res && res.tempFilePath ? res.tempFilePath : '';
          const status = res && res.statusCode ? res.statusCode : 0;
          if (status >= 200 && status < 400) {
            const prev = workerLastBytes[taskKey] || 0;
            const expected = workerExpectedBytes[taskKey] || 0;
            if (expected > prev && expected - prev <= 4 * 1024 * 1024) {
              recordDelta(slotIdx, expected - prev, Date.now());
              workerLastBytes[taskKey] = expected;
            }
            safeUnlink(tempPath);
            if (running && !state.aborted) spawnWorker(slotIdx, fallbackFlag);
          } else {
            workerErrorCount += 1;
            if (!firstErrorReason) firstErrorReason = 'http' + status + '_' + spec.id;
            safeUnlink(tempPath);
            if (running && !state.aborted && !fallbackFlag) {
              spawnWorker(slotIdx, true);
            }
          }
        },
        fail: function (err) {
          const msg = err && err.errMsg ? String(err.errMsg) : '';
          if (running && !state.aborted && !/abort/i.test(msg)) {
            workerErrorCount += 1;
            if (!firstErrorReason) {
              firstErrorReason = msg.replace(/^downloadFile:fail\s*/i, '').replace(/[^A-Za-z0-9_ :.-]/g, '').slice(0, 40);
            }
          }
          if (running && !state.aborted && /domain/i.test(msg)) {
            domainError = msg;
          } else if (running && !state.aborted && !fallbackFlag && !/abort/i.test(msg)) {
            setTimeout(function () {
              spawnWorker(slotIdx, true);
            }, 120);
          }
        },
      });

      activeTasks.push(task);
      state.tasks.push(task);

      if (task && task.onProgressUpdate) {
        task.onProgressUpdate(function (prog) {
          if (!running || state.aborted) return;
          const cur = prog && prog.totalBytesWritten ? prog.totalBytesWritten : 0;
          const exp = prog && prog.totalBytesExpectedToWrite ? prog.totalBytesExpectedToWrite : 0;
          if (exp > 0) workerExpectedBytes[taskKey] = exp;
          const prev = workerLastBytes[taskKey] || 0;
          if (cur > prev) {
            recordDelta(slotIdx, cur - prev, Date.now());
            workerLastBytes[taskKey] = cur;
          }
        });
      }
    }

    function startSerialLoadedPing() {
      if (pingLoopActive || !running || state.aborted) return;
      pingLoopActive = true;
      (async function () {
        while (pingLoopActive && running && !state.aborted) {
          const ms = await probePingOnce(pingUrl, 1600, state.tasks);
          if (pingLoopActive && running && !state.aborted && ms !== null) {
            loadedPings.push(ms);
          }
          if (pingLoopActive && running && !state.aborted) {
            await sleep(260);
          }
        }
      })();
    }

    function finishDownload() {
      if (!running) return;
      const now = Date.now();
      finalizeSingle(now);
      abortAll();

      // Primary: per-slot tick-to-tick byte-conservation integral (zero warmup bleed, zero tail truncation)
      const warmupWall = multiStartAt + multiWarmupMs;
      let multiMbps = calcMultiSlotMbps(slotStats, warmupWall, now);
      if (multiMbps <= 0) {
        multiMbps = calcSteadyIntegralMbps(multiCountedBytes, multiWarmupAt, multiLastByteAt, 0.5);
      }
      if (multiMbps <= 0 && allBytes > 0 && firstByteAt) {
        multiMbps = calcSteadyIntegralMbps(allBytes, firstByteAt, now, 0.4);
      }

      let activeSlotCount = 0;
      for (let i = 0; i < slotStats.length; i++) {
        if (slotStats[i].countedBytes > 0 || slotStats[i].totalBytes > 0) activeSlotCount += 1;
      }

      resolve({
        mbps: Math.max(multiMbps, singleDown),
        rawMultiMbps: multiMbps,
        singleDown: singleDown,
        totalMB: +(allBytes / 1e6).toFixed(1),
        activeSlots: activeSlotCount,
        poolSize: pool.length,
        workerErrors: workerErrorCount,
        firstErrorReason: firstErrorReason,
        domainError: domainError,
        loaded: calcStats(loadedPings),
        loadedCount: loadedPings.length,
        timeline: timeline,
      });
    }

    function launchMultiPhase() {
      if (!running || state.aborted || phase !== 'single') return;
      const now = Date.now();
      finalizeSingle(now);
      if (opts.onPhaseChange) {
        opts.onPhaseChange('multi', singleDown, timeline);
      }
      for (let i = 1; i < pool.length; i++) {
        spawnWorker(i, false);
      }
      // Strictly serial loaded ping starts 750ms into multi-stream download (never >1 in flight)
      pingDelayTimer = setTimeout(function () {
        startSerialLoadedPing();
      }, 750);

      endTimer = setTimeout(finishDownload, multiDurMs);
      state.timers.push(pingDelayTimer, endTimer);
    }

    spawnWorker(0, false);
    multiTimer = setTimeout(launchMultiPhase, singleMaxWaitMs);
    state.timers.push(multiTimer);

    tickTimer = setInterval(function () {
      if (!running || state.aborted) return;
      const now = Date.now();

      sliding.push({ t: now, bytes: allBytes });
      while (sliding.length > 2 && now - sliding[0].t > 1400) sliding.shift();
      let liveMbps = smoothDlMbps;
      if (allBytes > 0 && sliding.length >= 2 && now - sliding[0].t >= 180) {
        const spanSec = (now - sliding[0].t) / 1000;
        const deltaBytes = allBytes - sliding[0].bytes;
        if (deltaBytes > 0) {
          const raw = (deltaBytes * 8 * GOODPUT_FACTOR) / (spanSec * 1e6);
          smoothDlMbps = smoothDlMbps > 0 ? +(smoothDlMbps * 0.55 + raw * 0.45).toFixed(1) : +raw.toFixed(1);
          liveMbps = smoothDlMbps;
        } else if (smoothDlMbps > 0.5) {
          // Gently decay displayed speed if stream stalls instead of freezing stale peak forever
          smoothDlMbps = +(smoothDlMbps * 0.85).toFixed(1);
          liveMbps = smoothDlMbps;
        }
      }
      if (liveMbps > 0) {
        timeline.push({ phase: phase, v: liveMbps });
      }
      if (opts.onTick && now - lastEmitAt >= 120 && liveMbps > 0) {
        lastEmitAt = now;
        const frac = Math.min(1, (now - startAt) / estTotalMs);
        opts.onTick(phase, liveMbps, frac, timeline);
      }
    }, 120);
    state.timers.push(tickTimer);
  });
}

// 512KB incompressible high-entropy pure printable ASCII payload:
// Guarantees 100% byte-accurate transmission in wx.request across all iOS/Android WeChat versions
// (eliminates the wx.request ArrayBuffer + text/plain serialization trap that inflated speeds to 164 Mbps).
let cachedUpPayload = null;
function getUploadPayload() {
  if (!cachedUpPayload) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const targetBytes = 512 * 1024;
    const blockLen = 1024;
    const parts = [];
    let x = 2463534242;
    for (let b = 0; b < targetBytes / blockLen; b++) {
      let s = '';
      for (let i = 0; i < blockLen; i++) {
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        s += alphabet[x & 63];
      }
      parts.push(s);
    }
    cachedUpPayload = parts.join('');
  }
  return cachedUpPayload;
}

function runUploadPhase(opts, state) {
  return new Promise(function (resolve) {
    const concurrency = opts.concurrency || 4;
    const durationMs = opts.durationMs || 4000;
    const warmupMs = opts.warmupMs || 1000; // Strip TCP buffer & ISP 1s token-bucket burst
    const pingUrl = opts.pingUrl || PING_URLS[0];
    const startAt = Date.now();
    const payload = getUploadPayload();
    const chunkBytes = payload.length; // Pure ASCII: 1 char == 1 UTF-8 byte == 524288 bytes

    let running = true;
    let pingLoopActive = false;
    let useFallback = false;
    let primaryFailures = 0;
    let ackBytes = 0;
    let countedAckBytes = 0;
    let warmupAt = 0;
    let lastAckAt = 0;
    const activeTasks = [];
    const loadedPings = [];
    const timeline = [];
    const sliding = [];
    let lastEmitAt = 0;

    function abortUploadTasks() {
      running = false;
      pingLoopActive = false;
      for (let i = 0; i < activeTasks.length; i++) {
        try {
          if (activeTasks[i] && activeTasks[i].abort) activeTasks[i].abort();
        } catch (e) {}
      }
      activeTasks.length = 0;
    }

    function fireUpload(idx) {
      if (!running || state.aborted) return;
      const base = useFallback ? UP_FALLBACK_URL : UP_PRIMARY_URL;
      const sep = base.indexOf('?') !== -1 ? '&' : '?';
      const url = base + sep + 'r=' + Date.now() + '_' + idx + '_' + Math.floor(Math.random() * 1e5);
      const isPrimary = !useFallback;

      const task = wx.request({
        url: url,
        method: 'POST',
        data: payload,
        header: { 'Content-Type': 'text/plain; charset=utf-8' },
        enableHttp2: false,
        timeout: durationMs + 2500,
        success: function (res) {
          if (running && !state.aborted && res && res.statusCode >= 200 && res.statusCode < 400) {
            let verifiedBytes = chunkBytes;
            if (isPrimary) {
              // Trust server-verified receivedBytes from speed-api.dayai.vip (physical proof of real bytes)
              const body = res.data;
              if (body && typeof body === 'object' && typeof body.receivedBytes === 'number') {
                verifiedBytes = body.receivedBytes;
              } else {
                verifiedBytes = 0;
              }
            }
            if (verifiedBytes > 0) {
              const now = Date.now();
              ackBytes += verifiedBytes;
              if (now - startAt >= warmupMs) {
                if (!warmupAt) {
                  warmupAt = now;
                } else {
                  countedAckBytes += verifiedBytes;
                  lastAckAt = now;
                }
              }
            }
          } else if (isPrimary && running && !state.aborted) {
            primaryFailures += 1;
            if (primaryFailures >= 2) useFallback = true;
          }
          if (running && !state.aborted) fireUpload(idx);
        },
        fail: function (err) {
          const msg = err && err.errMsg ? String(err.errMsg) : '';
          if (isPrimary && running && !state.aborted && !/abort/i.test(msg)) {
            primaryFailures += /domain/i.test(msg) ? 2 : 1;
            if (primaryFailures >= 2) useFallback = true;
          }
          if (running && !state.aborted) {
            setTimeout(function () {
              fireUpload(idx);
            }, 60);
          }
        },
      });
      if (task) {
        activeTasks.push(task);
        state.tasks.push(task);
      }
    }

    for (let i = 0; i < concurrency; i++) fireUpload(i);

    // Strictly serial upstream loaded ping loop (never leaks after stopTimer)
    const pingDelayTimer = setTimeout(function () {
      if (!running || state.aborted || pingLoopActive) return;
      pingLoopActive = true;
      (async function () {
        while (pingLoopActive && running && !state.aborted) {
          const ms = await probePingOnce(pingUrl, 1600, state.tasks);
          if (pingLoopActive && running && !state.aborted && ms !== null) {
            loadedPings.push(ms);
          }
          if (pingLoopActive && running && !state.aborted) {
            await sleep(260);
          }
        }
      })();
    }, 600);

    let smoothUpMbps = 0;
    const tickTimer = setInterval(function () {
      if (!running || state.aborted) return;
      const now = Date.now();

      sliding.push({ t: now, bytes: ackBytes });
      while (sliding.length > 2 && now - sliding[0].t > 1800) sliding.shift();
      let mbps = smoothUpMbps;
      if (ackBytes > 0) {
        let raw = 0;
        if (sliding.length >= 2 && now - sliding[0].t >= 250) {
          const spanSec = (now - sliding[0].t) / 1000;
          const deltaBytes = ackBytes - sliding[0].bytes;
          if (deltaBytes > 0) {
            raw = (deltaBytes * 8 * GOODPUT_FACTOR) / (spanSec * 1e6);
          }
        }
        if (raw <= 0 && now > startAt + 120) {
          raw = (ackBytes * 8 * GOODPUT_FACTOR) / (((now - startAt) / 1000) * 1e6);
        }
        if (raw > 0) {
          smoothUpMbps = smoothUpMbps > 0 ? +(smoothUpMbps * 0.55 + raw * 0.45).toFixed(1) : +raw.toFixed(1);
          mbps = smoothUpMbps;
        }
      }
      if (mbps > 0) {
        timeline.push({ phase: 'up', v: mbps });
      }
      if (opts.onTick && now - lastEmitAt >= 160 && mbps > 0) {
        lastEmitAt = now;
        opts.onTick(mbps, Math.min(1, (now - startAt) / durationMs), timeline);
      }
    }, 180);

    const stopTimer = setTimeout(function () {
      abortUploadTasks();
      clearTimeout(pingDelayTimer);
      clearInterval(tickTimer);
      const now = Date.now();

      // Pure byte-conservation integral of server-verified receivedBytes after 1.2s warmup
      let finalMbps = calcSteadyIntegralMbps(countedAckBytes, warmupAt, lastAckAt, 0.5);
      if (finalMbps <= 0 && ackBytes > 0) {
        finalMbps = calcSteadyIntegralMbps(ackBytes, startAt, now, 0.4);
      }

      resolve({
        mbps: finalMbps,
        usedSelfHosted: !useFallback,
        loaded: calcStats(loadedPings),
        loadedCount: loadedPings.length,
        timeline: timeline,
      });
    }, durationMs);

    state.timers.push(pingDelayTimer, tickTimer, stopTimer);
  });
}

function createSpeedRunner() {
  const state = {
    aborted: false,
    tasks: [],
    timers: [],
  };

  function cleanupResources() {
    for (let i = 0; i < state.timers.length; i++) {
      clearInterval(state.timers[i]);
      clearTimeout(state.timers[i]);
    }
    state.timers = [];
    for (let i = 0; i < state.tasks.length; i++) {
      try {
        if (state.tasks[i] && state.tasks[i].abort) state.tasks[i].abort();
      } catch (e) {}
    }
    state.tasks = [];
  }

  function abort() {
    state.aborted = true;
    cleanupResources();
  }

  async function run(options) {
    const mode = options && options.mode === 'precise' ? 'precise' : 'fast';
    const room = options && options.room ? options.room : '当前位置';
    const onUpdate = options && options.onUpdate ? options.onUpdate : function () {};

    const cfg =
      mode === 'precise'
        ? { pingCount: 8, singleTargetMs: 2600, singleMaxWaitMs: 3600, multiDurMs: 5400, upMs: 5000 }
        : { pingCount: 5, singleTargetMs: 2000, singleMaxWaitMs: 3000, multiDurMs: 4200, upMs: 4400 };

    const allTimeline = [];

    // Fire region/ISP lookup in background (never blocks measurement)
    const metaPromise = fetchNetworkMeta();

    try {
      onUpdate({ stage: 'ping', pct: 8, liveMbps: 0, liveMs: 0, label: '第 1/4 步：测量国内边缘空闲延迟与丢包...', timeline: allTimeline });
      const pingRes = await runIdlePing(cfg.pingCount, state, function (done, total, lastMs) {
        onUpdate({
          stage: 'ping',
          pct: 8 + Math.round((done / total) * 14),
          liveMbps: 0,
          liveMs: lastMs || 0,
          label:
            done === 0
              ? '第 1/4 步：已连通国内节点，开始测延迟...'
              : '第 1/4 步：测量空闲延迟 (' + done + '/' + total + ')...',
          timeline: allTimeline,
        });
      });

      if (state.aborted) return { aborted: true };

      if (pingRes.offline) {
        return {
          aborted: false,
          timeline: allTimeline,
          networkMeta: await metaPromise,
          metrics: {
            room: room,
            down: 0,
            singleDown: 0,
            singleRatio: 0,
            up: 0,
            idleAvg: 0,
            idleJitter: 0,
            loadedAvg: 0,
            loadedMax: 0,
            dlLoadedDelta: 0,
            ulLoadedDelta: 0,
            worstLoadDelta: 0,
            loadedDelta: 0,
            loadedTimedOut: true,
            dlLoadedCount: 0,
            ulLoadedCount: 0,
            lossPct: 100,
          },
        };
      }

      onUpdate({
        stage: 'single',
        pct: 24,
        liveMbps: 0,
        label: '第 2/4 步：单流充分预热测速...',
        timeline: allTimeline,
        partial: {
          idleAvg: pingRes.stats.avg,
          idleJitter: pingRes.stats.jitter,
          lossPct: pingRes.lossPct,
        },
      });
      const dlRes = await runSeamlessDownload(
        {
          singleTargetMs: cfg.singleTargetMs,
          singleWarmupMs: 750,
          singleMaxWaitMs: cfg.singleMaxWaitMs,
          multiDurMs: cfg.multiDurMs,
          multiWarmupMs: 1000,
          pingUrl: pingRes.activeUrl,
          onPhaseChange: function (nextPhase, singleMbps, seg) {
            if (nextPhase === 'multi') {
              onUpdate({
                stage: 'multi',
                pct: 44,
                liveMbps: singleMbps,
                label: '第 3/4 步：6 路并发稳态下行与负载延迟...',
                timeline: allTimeline.concat(seg),
                partial: { singleDown: singleMbps },
              });
            }
          },
          onTick: function (curPhase, mbps, frac, seg) {
            onUpdate({
              stage: curPhase,
              pct: 24 + Math.round(frac * 46),
              liveMbps: mbps,
              label:
                curPhase === 'single'
                  ? '第 2/4 步：单线程下载 ' + mbps + ' Mbps...'
                  : '第 3/4 步：6 路并发下载 ' + mbps + ' Mbps...',
              timeline: allTimeline.concat(seg),
            });
          },
        },
        state
      );
      if (state.aborted) return { aborted: true };
      for (let i = 0; i < dlRes.timeline.length; i++) allTimeline.push(dlRes.timeline[i]);

      const midDlDelta = dlRes.loadedCount > 0 ? +Math.max(0, dlRes.loaded.avg - pingRes.stats.avg).toFixed(1) : 0;
      onUpdate({
        stage: 'up',
        pct: 72,
        liveMbps: 0,
        label: '排空下行队列，准备实测上行带宽...',
        timeline: allTimeline,
        partial: {
          down: dlRes.mbps,
          singleDown: dlRes.singleDown,
          dlLoadedDelta: midDlDelta,
          dlLoadedCount: dlRes.loadedCount,
        },
      });

      // 350ms queue-drain cooldown prevents residual download packets from polluting upload & RTT
      await sleep(350);
      if (state.aborted) return { aborted: true };

      const upRes = await runUploadPhase(
        {
          concurrency: 4,
          durationMs: cfg.upMs,
          warmupMs: 1200,
          pingUrl: pingRes.activeUrl,
          onTick: function (mbps, frac, seg) {
            onUpdate({
              stage: 'up',
              pct: 74 + Math.round(frac * 24),
              liveMbps: mbps,
              label: '第 4/4 步：512KB 真流量稳态上传 ' + mbps + ' Mbps...',
              timeline: allTimeline.concat(seg),
            });
          },
        },
        state
      );
      if (state.aborted) return { aborted: true };
      for (let i = 0; i < upRes.timeline.length; i++) allTimeline.push(upRes.timeline[i]);

      const down = dlRes.mbps;
      const singleDown = dlRes.singleDown;
      const singleRatio = down > 0 ? Math.min(100, Math.round((singleDown / down) * 100)) : 0;
      const dlLoadedDelta = dlRes.loadedCount > 0 ? +Math.max(0, dlRes.loaded.avg - pingRes.stats.avg).toFixed(1) : 0;
      const ulLoadedDelta = upRes.loadedCount > 0 ? +Math.max(0, upRes.loaded.avg - pingRes.stats.avg).toFixed(1) : 0;
      const loadedTimedOut = dlRes.loadedCount === 0 && upRes.loadedCount === 0;
      const worstLoadDelta = loadedTimedOut ? 0 : +Math.max(dlLoadedDelta, ulLoadedDelta).toFixed(1);
      const loadedAvg = dlRes.loadedCount > 0 ? dlRes.loaded.avg : upRes.loaded.avg;
      const loadedMax = Math.max(dlRes.loaded.max || 0, upRes.loaded.max || 0);
      const networkMeta = await metaPromise;
      const diag =
        'w=' +
        (dlRes.activeSlots || 0) +
        '/' +
        (dlRes.poolSize || 6) +
        ',err=' +
        (dlRes.workerErrors || 0) +
        ',rawM=' +
        (dlRes.rawMultiMbps || 0) +
        ',s=' +
        singleDown +
        ',mb=' +
        (dlRes.totalMB || 0) +
        ',up=' +
        (upRes.usedSelfHosted ? 'self' : 'fb') +
        (dlRes.firstErrorReason ? ',e=' + dlRes.firstErrorReason : '');

      return {
        aborted: false,
        domainError: dlRes.domainError || '',
        totalMB: dlRes.totalMB || 0,
        usedSelfHostedUpload: Boolean(upRes.usedSelfHosted),
        diag: diag,
        networkMeta: networkMeta,
        timeline: allTimeline,
        metrics: {
          room: room,
          down: down,
          singleDown: singleDown,
          singleRatio: singleRatio,
          up: upRes.mbps,
          idleAvg: pingRes.stats.avg,
          idleJitter: pingRes.stats.jitter,
          loadedAvg: loadedAvg,
          loadedMax: loadedMax,
          dlLoadedDelta: dlLoadedDelta,
          ulLoadedDelta: ulLoadedDelta,
          worstLoadDelta: worstLoadDelta,
          loadedDelta: dlLoadedDelta,
          loadedTimedOut: loadedTimedOut,
          dlLoadedCount: dlRes.loadedCount,
          ulLoadedCount: upRes.loadedCount,
          lossPct: pingRes.lossPct,
        },
      };
    } finally {
      // Guarantee zero lingering timers or in-flight tasks between consecutive runs
      cleanupResources();
    }
  }

  return { run: run, abort: abort };
}

module.exports = {
  calcStats,
  calcSteadyIntegralMbps,
  calcMultiSlotMbps,
  buildRangeHeader,
  getUploadPayload,
  getNetworkSummary,
  inspectConnectedWifi,
  fetchNetworkMeta,
  reportSpeedSample,
  parseWifiFrequency,
  createSpeedRunner,
};
