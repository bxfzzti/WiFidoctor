// Native WeChat Mini Program multi-stage speedtest & Wi-Fi hardware inspector.
// Pure ES2018 CommonJS (zero ?? / ?.), throttled callbacks for lean setData.

const { PING_URLS, DL_URLS, UP_URL } = require('./endpoints.js');

const TCP_OVERHEAD_FACTOR = 1.06;

function sleep(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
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
    const sep = url.indexOf('?') !== -1 ? '&' : '?';
    const fullUrl = url + sep + 't=' + t0 + '_' + Math.floor(Math.random() * 1e6);
    let settled = false;
    const task = wx.request({
      url: fullUrl,
      method: 'HEAD',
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
    if (i + 1 < count && !state.aborted) await sleep(65);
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

function runDownloadPhase(opts, state) {
  return new Promise(function (resolve) {
    const concurrency = opts.concurrency || 3;
    const durationMs = opts.durationMs || 3800;
    const warmupMs = opts.warmupMs || 500;
    const phaseName = opts.phase || 'multi';
    const pingUrl = opts.pingUrl || PING_URLS[0];
    const startAt = Date.now();

    let running = true;
    let totalBytes = 0;
    let warmupBytes = 0;
    let warmupCaptured = false;
    let warmupTime = startAt + warmupMs;
    const workerLastBytes = {};
    const activeTasks = [];
    const loadedPings = [];
    const timeline = [];
    let lastEmitAt = 0;

    function abortAll() {
      running = false;
      for (let i = 0; i < activeTasks.length; i++) {
        try {
          activeTasks[i].abort();
        } catch (e) {}
      }
    }

    function launchWorker(idx) {
      if (!running || state.aborted) return;
      const baseUrl = DL_URLS[idx % DL_URLS.length];
      const sep = baseUrl.indexOf('?') !== -1 ? '&' : '?';
      const url = baseUrl + sep + 'r=' + Date.now() + '_' + idx + '_' + Math.floor(Math.random() * 1e5);
      const taskKey = idx + '_' + Date.now() + '_' + Math.random();
      workerLastBytes[taskKey] = 0;

      const task = wx.downloadFile({
        url: url,
        timeout: durationMs + 2500,
        success: function () {
          if (running && !state.aborted) launchWorker(idx);
        },
        fail: function () {
          // Aborted or timed out cleanly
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
            totalBytes += cur - prev;
            workerLastBytes[taskKey] = cur;
          }
        });
      }
    }

    for (let i = 0; i < concurrency; i++) launchWorker(i);

    let pingTimer = null;
    if (opts.measureLoadedPing) {
      pingTimer = setInterval(function () {
        if (!running || state.aborted) return;
        probePingOnce(pingUrl, 1600, state.tasks).then(function (ms) {
          if (running && !state.aborted && ms !== null) loadedPings.push(ms);
        });
      }, 360);
    }

    const tickTimer = setInterval(function () {
      if (!running || state.aborted) return;
      const now = Date.now();
      const elapsed = now - startAt;
      if (!warmupCaptured && elapsed >= warmupMs) {
        warmupCaptured = true;
        warmupBytes = totalBytes;
        warmupTime = now;
      }
      const measBytes = warmupCaptured ? Math.max(0, totalBytes - warmupBytes) : totalBytes;
      const measSec = Math.max(0.25, (now - (warmupCaptured ? warmupTime : startAt)) / 1000);
      const mbps = +((measBytes * 8 * TCP_OVERHEAD_FACTOR) / (measSec * 1e6)).toFixed(1);
      timeline.push({ phase: phaseName, v: mbps });
      if (opts.onTick && now - lastEmitAt >= 160) {
        lastEmitAt = now;
        opts.onTick(mbps, Math.min(1, elapsed / durationMs), timeline);
      }
    }, 150);

    const stopTimer = setTimeout(function () {
      clearInterval(tickTimer);
      if (pingTimer) clearInterval(pingTimer);
      abortAll();
      const now = Date.now();
      const measBytes = warmupCaptured ? Math.max(0, totalBytes - warmupBytes) : totalBytes;
      const measSec = Math.max(0.4, (now - (warmupCaptured ? warmupTime : startAt)) / 1000);
      const finalMbps = +((measBytes * 8 * TCP_OVERHEAD_FACTOR) / (measSec * 1e6)).toFixed(1);
      resolve({
        mbps: finalMbps,
        loaded: calcStats(loadedPings),
        loadedCount: loadedPings.length,
        timeline: timeline,
      });
    }, durationMs);

    state.timers.push(tickTimer, stopTimer);
    if (pingTimer) state.timers.push(pingTimer);
  });
}

let cachedUpBuf = null;
function getUploadBuffer() {
  if (!cachedUpBuf) {
    const arr = new Uint8Array(256 * 1024);
    for (let i = 0; i < arr.length; i++) {
      arr[i] = (i * 131 + 17) & 255;
    }
    cachedUpBuf = arr.buffer;
  }
  return cachedUpBuf;
}

function runUploadPhase(opts, state) {
  return new Promise(function (resolve) {
    const concurrency = opts.concurrency || 3;
    const durationMs = opts.durationMs || 3200;
    const pingUrl = opts.pingUrl || PING_URLS[0];
    const startAt = Date.now();
    const payload = getUploadBuffer();
    const chunkBytes = payload.byteLength;

    let running = true;
    let ackBytes = 0;
    const loadedPings = [];
    const timeline = [];
    let lastEmitAt = 0;

    function fireUpload(idx) {
      if (!running || state.aborted) return;
      const url = UP_URL + '&r=' + Date.now() + '_' + idx + '_' + Math.floor(Math.random() * 1e5);
      const task = wx.request({
        url: url,
        method: 'POST',
        data: payload,
        header: { 'Content-Type': 'application/octet-stream' },
        timeout: durationMs + 1500,
        success: function (res) {
          if (running && !state.aborted && res && res.statusCode >= 200 && res.statusCode < 400) {
            ackBytes += chunkBytes;
          }
          if (running && !state.aborted) fireUpload(idx);
        },
        fail: function () {
          if (running && !state.aborted) {
            setTimeout(function () {
              fireUpload(idx);
            }, 120);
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
    }, 360);

    const tickTimer = setInterval(function () {
      if (!running || state.aborted) return;
      const now = Date.now();
      const elapsedSec = Math.max(0.3, (now - startAt) / 1000);
      const mbps = +((ackBytes * 8 * TCP_OVERHEAD_FACTOR) / (elapsedSec * 1e6)).toFixed(1);
      timeline.push({ phase: 'up', v: mbps });
      if (opts.onTick && now - lastEmitAt >= 160) {
        lastEmitAt = now;
        opts.onTick(mbps, Math.min(1, (now - startAt) / durationMs), timeline);
      }
    }, 160);

    const stopTimer = setTimeout(function () {
      running = false;
      clearInterval(tickTimer);
      clearInterval(pingTimer);
      const elapsedSec = Math.max(0.4, (Date.now() - startAt) / 1000);
      const finalMbps = +((ackBytes * 8 * TCP_OVERHEAD_FACTOR) / (elapsedSec * 1e6)).toFixed(1);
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
        ? { pingCount: 10, singleMs: 2800, multiMs: 5200, upMs: 4200 }
        : { pingCount: 6, singleMs: 1800, multiMs: 3200, upMs: 2600 };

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

    onUpdate({ stage: 'single', pct: 24, liveMbps: 0, label: '第 2/4 步：测量单线程下载（检测微丢包）...', timeline: allTimeline });
    const singleRes = await runDownloadPhase(
      {
        phase: 'single',
        concurrency: 1,
        durationMs: cfg.singleMs,
        warmupMs: 350,
        pingUrl: pingRes.activeUrl,
        measureLoadedPing: false,
        onTick: function (mbps, frac, seg) {
          onUpdate({
            stage: 'single',
            pct: 24 + Math.round(frac * 18),
            liveMbps: mbps,
            label: '第 2/4 步：单线程下载 ' + mbps + ' Mbps...',
            timeline: allTimeline.concat(seg),
          });
        },
      },
      state
    );
    if (state.aborted) return { aborted: true };
    for (let i = 0; i < singleRes.timeline.length; i++) allTimeline.push(singleRes.timeline[i]);

    onUpdate({ stage: 'multi', pct: 44, liveMbps: singleRes.mbps, label: '第 3/4 步：多线并发下载与下载负载延迟...', timeline: allTimeline });
    const multiRes = await runDownloadPhase(
      {
        phase: 'multi',
        concurrency: 4,
        durationMs: cfg.multiMs,
        warmupMs: 500,
        pingUrl: pingRes.activeUrl,
        measureLoadedPing: true,
        onTick: function (mbps, frac, seg) {
          onUpdate({
            stage: 'multi',
            pct: 44 + Math.round(frac * 28),
            liveMbps: mbps,
            label: '第 3/4 步：多线并发下载 ' + mbps + ' Mbps...',
            timeline: allTimeline.concat(seg),
          });
        },
      },
      state
    );
    if (state.aborted) return { aborted: true };
    for (let i = 0; i < multiRes.timeline.length; i++) allTimeline.push(multiRes.timeline[i]);

    onUpdate({ stage: 'up', pct: 74, liveMbps: 0, label: '第 4/4 步：测量上传带宽与上行 Bufferbloat...', timeline: allTimeline });
    const upRes = await runUploadPhase(
      {
        concurrency: 3,
        durationMs: cfg.upMs,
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

    const down = Math.max(multiRes.mbps, singleRes.mbps);
    const singleDown = singleRes.mbps;
    const singleRatio = down > 0 ? Math.min(100, Math.round((singleDown / down) * 100)) : 0;
    const dlLoadedDelta = multiRes.loadedCount > 0 ? +Math.max(0, multiRes.loaded.avg - pingRes.stats.avg).toFixed(1) : 0;
    const ulLoadedDelta = upRes.loadedCount > 0 ? +Math.max(0, upRes.loaded.avg - pingRes.stats.avg).toFixed(1) : 0;
    const loadedTimedOut = multiRes.loadedCount === 0 && upRes.loadedCount === 0;
    const worstLoadDelta = loadedTimedOut ? 0 : +Math.max(dlLoadedDelta, ulLoadedDelta).toFixed(1);
    const loadedAvg = multiRes.loadedCount > 0 ? multiRes.loaded.avg : upRes.loaded.avg;
    const loadedMax = Math.max(multiRes.loaded.max || 0, upRes.loaded.max || 0);

    return {
      aborted: false,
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
        dlLoadedCount: multiRes.loadedCount,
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
