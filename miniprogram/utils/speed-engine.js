// Native WeChat Mini Program gigabit-capable multi-stage speedtest & Wi-Fi inspector.
// Pure ES2018 CommonJS (zero ?? / ?.), throttled callbacks for lean setData.

const { PING_URLS, DL_POOL, DL_SOURCES, UP_URL } = require('./endpoints.js');

// Report honest application-layer goodput (1.0x, same convention as Speedtest/USTC/Fast.com):
// a 1000BASE-T gigabit Ethernet link tops out naturally around ~930-949 Mbps rather than >1000 Mbps.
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

function calcStats(arr) {
  if (!arr || !arr.length) {
    return { min: 0, avg: 0, max: 0, jitter: 0, count: 0 };
  }
  const sorted = arr.slice().sort(function (a, b) {
    return a - b;
  });
  let sum = 0;
  for (let i = 0; i < sorted.length; i++) sum += sorted[i];
  let diffSum = 0;
  for (let i = 1; i < arr.length; i++) diffSum += Math.abs(arr[i] - arr[i - 1]);
  return {
    min: +sorted[0].toFixed(1),
    avg: +(sum / sorted.length).toFixed(1),
    max: +sorted[sorted.length - 1].toFixed(1),
    jitter: +(arr.length > 1 ? diffSum / (arr.length - 1) : 0).toFixed(1),
    count: arr.length,
  };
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

function probePingOnce(url, timeoutMs, tracker) {
  return new Promise(function (resolve) {
    const t0 = Date.now();
    let settled = false;
    // Do NOT append random query params here: random ?t= busts CDN edge cache and forces origin round-trips (~115ms vs ~12ms).
    // Use enableCache: false + Cache-Control: no-cache to bypass device cache while still hitting the nearest CDN edge node.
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
  let warm = await probePingOnce(activeUrl, 2500, state.tasks);
  if (warm === null && !state.aborted && PING_URLS.length > 1) {
    activeUrl = PING_URLS[1];
    warm = await probePingOnce(activeUrl, 2500, state.tasks);
  }
  const samples = [];
  let lost = 0;
  for (let i = 0; i < count; i++) {
    if (state.aborted) break;
    const ms = await probePingOnce(activeUrl, 2000, state.tasks);
    if (ms !== null) samples.push(ms);
    else lost += 1;
    if (onProgress) onProgress(i + 1, count);
    if (i + 1 < count && !state.aborted) await sleep(55);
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

// Seamless Single -> Multi 8-stream HTTP/1.1 download engine:
// 1. Anchors sampling strictly on TTFB (first byte received), never penalizing DNS/TLS.
// 2. Keeps the warm single-stream TCP flow alive straight into 8-stream multi-download.
// 3. Uses enableHttp2: false to guarantee 8 independent TCP connections (no iOS H2 coalescing).
// 4. Recovers tail bytes & unlinks temp files on early completion so 1000 Mbps never stalls.
function runSeamlessDownload(opts, state) {
  return new Promise(function (resolve) {
    const singleTargetMs = opts.singleTargetMs || 1500;
    const singleWarmupMs = opts.singleWarmupMs || 350;
    const singleMaxWaitMs = opts.singleMaxWaitMs || 2400;
    const multiDurMs = opts.multiDurMs || 3600;
    const multiWarmupMs = opts.multiWarmupMs || 600;
    const pingUrl = opts.pingUrl || PING_URLS[0];
    const pool = DL_POOL;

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

    let domainError = '';
    const workerLastBytes = {};
    const activeTasks = [];
    const loadedPings = [];
    const timeline = [];
    const sliding = [];
    let lastEmitAt = 0;
    let multiTimer = null;
    let endTimer = null;
    let pingTimer = null;
    let tickTimer = null;

    function abortAll() {
      running = false;
      if (multiTimer) clearTimeout(multiTimer);
      if (endTimer) clearTimeout(endTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (tickTimer) clearInterval(tickTimer);
      for (let i = 0; i < activeTasks.length; i++) {
        try {
          if (activeTasks[i] && activeTasks[i].abort) activeTasks[i].abort();
        } catch (e) {}
      }
    }

    function recordDelta(delta, now) {
      if (!running || state.aborted || delta <= 0) return;
      allBytes += delta;
      if (!firstByteAt) {
        firstByteAt = now;
        // Anchor single-stream duration from TTFB so DNS/TLS handshake never eats the window
        if (phase === 'single' && multiTimer) {
          clearTimeout(multiTimer);
          multiTimer = setTimeout(launchMultiPhase, Math.max(400, singleTargetMs));
          state.timers.push(multiTimer);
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
      }
    }

    function finalizeSingle(now) {
      if (phase !== 'single') return;
      phase = 'multi';
      multiStartAt = now;
      if (singleCountedBytes > 0 && singleEndAt > singleWarmupAt) {
        const sec1 = Math.max(0.25, (singleEndAt - singleWarmupAt) / 1000);
        singleDown = +((singleCountedBytes * 8 * GOODPUT_FACTOR) / (sec1 * 1e6)).toFixed(1);
      } else if (allBytes > 0 && firstByteAt) {
        const secFallback = Math.max(0.35, (now - firstByteAt) / 1000);
        singleDown = +((allBytes * 8 * GOODPUT_FACTOR) / (secFallback * 1e6)).toFixed(1);
      }
    }

    function spawnWorker(slotIdx, fallbackFlag) {
      if (!running || state.aborted) return;
      const spec = fallbackFlag ? DL_SOURCES.alipay : pool[slotIdx % pool.length];
      const baseUrl = spec.url;
      const sep = baseUrl.indexOf('?') !== -1 ? '&' : '?';
      const url = baseUrl + sep + 'r=' + Date.now() + '_' + slotIdx + '_' + Math.floor(Math.random() * 1e5);
      const taskKey = slotIdx + '_' + Date.now() + '_' + Math.random();
      workerLastBytes[taskKey] = 0;

      const task = wx.downloadFile({
        url: url,
        timeout: singleMaxWaitMs + multiDurMs + 3000,
        enableHttp2: false,
        success: function (res) {
          const tempPath = res && res.tempFilePath ? res.tempFilePath : '';
          const status = res && res.statusCode ? res.statusCode : 0;
          if (status >= 200 && status < 400) {
            // Recover tail bytes if file finished between onProgressUpdate ticks
            const prev = workerLastBytes[taskKey] || 0;
            if (spec.size && spec.size > prev) {
              recordDelta(spec.size - prev, Date.now());
              workerLastBytes[taskKey] = spec.size;
            }
            safeUnlink(tempPath);
            if (running && !state.aborted) spawnWorker(slotIdx, fallbackFlag);
          } else {
            safeUnlink(tempPath);
            if (running && !state.aborted && !fallbackFlag) {
              spawnWorker(slotIdx, true);
            }
          }
        },
        fail: function (err) {
          const msg = err && err.errMsg ? String(err.errMsg) : '';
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
          const prev = workerLastBytes[taskKey] || 0;
          if (cur > prev) {
            recordDelta(cur - prev, Date.now());
            workerLastBytes[taskKey] = cur;
          }
        });
      }
    }

    function finishDownload() {
      if (!running) return;
      const now = Date.now();
      finalizeSingle(now);
      abortAll();

      let finalBytes = multiCountedBytes;
      let startT = multiWarmupAt || (multiStartAt ? multiStartAt + multiWarmupMs : startAt);
      let endT = multiLastByteAt > startT ? multiLastByteAt : now;

      if (finalBytes <= 0 && allBytes > 0) {
        finalBytes = allBytes;
        startT = firstByteAt || startAt;
        endT = now;
      }

      const sec = Math.max(0.35, (endT - startT) / 1000);
      const multiMbps = finalBytes > 0 ? +((finalBytes * 8 * GOODPUT_FACTOR) / (sec * 1e6)).toFixed(1) : 0;
      resolve({
        mbps: Math.max(multiMbps, singleDown),
        singleDown: singleDown,
        totalMB: +(allBytes / 1e6).toFixed(1),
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
      // Keep warm worker 0 flowing and launch workers 1..7 (8 concurrent HTTP/1.1 streams total)
      for (let i = 1; i < pool.length; i++) {
        spawnWorker(i, false);
      }
      pingTimer = setInterval(function () {
        if (!running || state.aborted) return;
        probePingOnce(pingUrl, 1600, state.tasks).then(function (ms) {
          if (running && !state.aborted && ms !== null) loadedPings.push(ms);
        });
      }, 340);
      endTimer = setTimeout(finishDownload, multiDurMs);
      state.timers.push(pingTimer, endTimer);
    }

    // Start single-stream leader (slot 0)
    spawnWorker(0, false);
    multiTimer = setTimeout(launchMultiPhase, singleMaxWaitMs);
    state.timers.push(multiTimer);

    const estTotalMs = singleTargetMs + multiDurMs + 300;
    let smoothDlMbps = 0;
    tickTimer = setInterval(function () {
      if (!running || state.aborted) return;
      const now = Date.now();
      sliding.push({ t: now, bytes: allBytes });
      while (sliding.length > 2 && now - sliding[0].t > 1250) sliding.shift();
      let liveMbps = smoothDlMbps;
      if (sliding.length >= 2 && now - sliding[0].t >= 450) {
        const spanSec = (now - sliding[0].t) / 1000;
        const raw = ((allBytes - sliding[0].bytes) * 8 * GOODPUT_FACTOR) / (spanSec * 1e6);
        smoothDlMbps = smoothDlMbps > 0 ? +(smoothDlMbps * 0.45 + raw * 0.55).toFixed(1) : +raw.toFixed(1);
        liveMbps = smoothDlMbps;
      }
      timeline.push({ phase: phase, v: liveMbps });
      if (opts.onTick && now - lastEmitAt >= 150) {
        lastEmitAt = now;
        const frac = Math.min(1, (now - startAt) / estTotalMs);
        opts.onTick(phase, liveMbps, frac, timeline);
      }
    }, 140);
    state.timers.push(tickTimer);
  });
}

let cachedUpBuf = null;
function getUploadBuffer() {
  if (!cachedUpBuf) {
    // 256 KB incompressible high-entropy payload (xorshift32 avoids transparent compression)
    const arr = new Uint8Array(256 * 1024);
    let x = 2463534242;
    for (let i = 0; i < arr.length; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      arr[i] = x & 255;
    }
    cachedUpBuf = arr.buffer;
  }
  return cachedUpBuf;
}

function runUploadPhase(opts, state) {
  return new Promise(function (resolve) {
    const concurrency = opts.concurrency || 4;
    const durationMs = opts.durationMs || 3200;
    const warmupMs = opts.warmupMs || 350;
    const pingUrl = opts.pingUrl || PING_URLS[0];
    const startAt = Date.now();
    const payload = getUploadBuffer();
    const chunkBytes = payload.byteLength;

    let running = true;
    let ackBytes = 0;
    let countedAckBytes = 0;
    let warmupAt = 0;
    let lastAckAt = 0;
    const loadedPings = [];
    const timeline = [];
    const sliding = [];
    let lastEmitAt = 0;

    function fireUpload(idx) {
      if (!running || state.aborted) return;
      const url = UP_URL + '&r=' + Date.now() + '_' + idx + '_' + Math.floor(Math.random() * 1e5);
      const task = wx.request({
        url: url,
        method: 'POST',
        data: payload,
        header: { 'Content-Type': 'text/plain' },
        enableHttp2: false,
        timeout: durationMs + 1500,
        success: function (res) {
          if (running && !state.aborted && res && res.statusCode >= 200 && res.statusCode < 400) {
            const now = Date.now();
            ackBytes += chunkBytes;
            if (now - startAt >= warmupMs) {
              if (!warmupAt) {
                warmupAt = now;
              } else {
                countedAckBytes += chunkBytes;
                lastAckAt = now;
              }
            }
          }
          if (running && !state.aborted) fireUpload(idx);
        },
        fail: function () {
          if (running && !state.aborted) {
            setTimeout(function () {
              fireUpload(idx);
            }, 100);
          }
        },
      });
      if (task) state.tasks.push(task);
    }

    for (let i = 0; i < concurrency; i++) fireUpload(i);

    const pingTimer = setInterval(function () {
      if (!running || state.aborted) return;
      probePingOnce(pingUrl, 1600, state.tasks).then(function (ms) {
        if (running && !state.aborted && ms !== null) loadedPings.push(ms);
      });
    }, 340);

    let smoothUpMbps = 0;
    const tickTimer = setInterval(function () {
      if (!running || state.aborted) return;
      const now = Date.now();
      sliding.push({ t: now, bytes: ackBytes });
      while (sliding.length > 2 && now - sliding[0].t > 1250) sliding.shift();
      let mbps = smoothUpMbps;
      if (sliding.length >= 2 && now - sliding[0].t >= 450) {
        const spanSec = (now - sliding[0].t) / 1000;
        const raw = ((ackBytes - sliding[0].bytes) * 8 * GOODPUT_FACTOR) / (spanSec * 1e6);
        smoothUpMbps = smoothUpMbps > 0 ? +(smoothUpMbps * 0.5 + raw * 0.5).toFixed(1) : +raw.toFixed(1);
        mbps = smoothUpMbps;
      }
      timeline.push({ phase: 'up', v: mbps });
      if (opts.onTick && now - lastEmitAt >= 150) {
        lastEmitAt = now;
        opts.onTick(mbps, Math.min(1, (now - startAt) / durationMs), timeline);
      }
    }, 150);

    const stopTimer = setTimeout(function () {
      running = false;
      clearInterval(tickTimer);
      clearInterval(pingTimer);
      const now = Date.now();
      let finalMbps = 0;
      if (countedAckBytes > 0 && lastAckAt > warmupAt) {
        const sec = Math.max(0.35, (lastAckAt - warmupAt) / 1000);
        finalMbps = +((countedAckBytes * 8 * GOODPUT_FACTOR) / (sec * 1e6)).toFixed(1);
      } else if (ackBytes > 0) {
        const sec = Math.max(0.4, (now - startAt) / 1000);
        finalMbps = +((ackBytes * 8 * GOODPUT_FACTOR) / (sec * 1e6)).toFixed(1);
      }
      resolve({
        mbps: finalMbps,
        loaded: calcStats(loadedPings),
        loadedCount: loadedPings.length,
        timeline: timeline,
      });
    }, durationMs);

    state.timers.push(tickTimer, pingTimer, stopTimer);
  });
}

function createSpeedRunner() {
  const state = {
    aborted: false,
    tasks: [],
    timers: [],
  };

  function abort() {
    state.aborted = true;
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

  async function run(options) {
    const mode = options && options.mode === 'precise' ? 'precise' : 'fast';
    const room = options && options.room ? options.room : '当前位置';
    const onUpdate = options && options.onUpdate ? options.onUpdate : function () {};

    const cfg =
      mode === 'precise'
        ? { pingCount: 10, singleTargetMs: 2400, singleMaxWaitMs: 3200, multiDurMs: 5200, upMs: 4600 }
        : { pingCount: 6, singleTargetMs: 1400, singleMaxWaitMs: 2200, multiDurMs: 3400, upMs: 3000 };

    const allTimeline = [];

    onUpdate({ stage: 'ping', pct: 8, liveMbps: 0, label: '第 1/4 步：测量国内边缘空闲延迟与丢包...', timeline: allTimeline });
    const pingRes = await runIdlePing(cfg.pingCount, state, function (done, total) {
      onUpdate({
        stage: 'ping',
        pct: 8 + Math.round((done / total) * 14),
        liveMbps: 0,
        label: '第 1/4 步：测量空闲延迟 (' + done + '/' + total + ')...',
        timeline: allTimeline,
      });
    });

    if (state.aborted) return { aborted: true };

    if (pingRes.offline) {
      return {
        aborted: false,
        timeline: allTimeline,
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
      label: '第 2/4 步：单流预热测速（锚定首字节）...',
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
        singleWarmupMs: 350,
        singleMaxWaitMs: cfg.singleMaxWaitMs,
        multiDurMs: cfg.multiDurMs,
        multiWarmupMs: 600,
        pingUrl: pingRes.activeUrl,
        onPhaseChange: function (nextPhase, singleMbps, seg) {
          if (nextPhase === 'multi') {
            onUpdate({
              stage: 'multi',
              pct: 44,
              liveMbps: singleMbps,
              label: '第 3/4 步：8 路并发拉满下行与负载延迟...',
              timeline: allTimeline.concat(seg),
              partial: { singleDown: singleMbps },
            });
          }
        },
        onTick: function (curPhase, mbps, frac, seg) {
          onUpdate({
            stage: curPhase,
            pct: 24 + Math.round(frac * 48),
            liveMbps: mbps,
            label:
              curPhase === 'single'
                ? '第 2/4 步：单线程下载 ' + mbps + ' Mbps...'
                : '第 3/4 步：8 路并发下载 ' + mbps + ' Mbps...',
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
      pct: 74,
      liveMbps: 0,
      label: '第 4/4 步：4 路长连接测量上传与上行 Bufferbloat...',
      timeline: allTimeline,
      partial: {
        down: dlRes.mbps,
        singleDown: dlRes.singleDown,
        dlLoadedDelta: midDlDelta,
        dlLoadedCount: dlRes.loadedCount,
      },
    });
    const upRes = await runUploadPhase(
      {
        concurrency: 4,
        durationMs: cfg.upMs,
        warmupMs: 350,
        pingUrl: pingRes.activeUrl,
        onTick: function (mbps, frac, seg) {
          onUpdate({
            stage: 'up',
            pct: 74 + Math.round(frac * 24),
            liveMbps: mbps,
            label: '第 4/4 步：上行并发压测 ' + mbps + ' Mbps...',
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

    return {
      aborted: false,
      domainError: dlRes.domainError || '',
      totalMB: dlRes.totalMB || 0,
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
  }

  return { run: run, abort: abort };
}

module.exports = {
  calcStats,
  getNetworkSummary,
  inspectConnectedWifi,
  parseWifiFrequency,
  createSpeedRunner,
};
