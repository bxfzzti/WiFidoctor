// WiFidoctor WeChat Mini Program main page.
// Strictly ES2018 (no ?? or ?.), lean setData, Canvas 2D retry-token init.

const {
  calcEffectiveLoadDelta,
  calcGrade,
  calcScore,
  getRankInfo,
  calcBeatPct,
  calcMovieSeconds,
  evaluateScenes,
  interpret,
  parsePlanMbps,
} = require('../../utils/logic.js');
const { AD_UNIT_ID } = require('../../utils/endpoints.js');
const { ROUTER_BRANDS, QUICK_RULES, buildMiniProgramReport } = require('../../utils/router-guide.js');
const {
  getNetworkSummary,
  inspectConnectedWifi,
  reportSpeedSample,
  createSpeedRunner,
} = require('../../utils/speed-engine.js');

const HISTORY_STORAGE_KEY = 'wfd_mp_history_v1';
const ROOMS = ['当前位置', '客厅', '卧室', '书房', '卫生间'];
const PLANS = ['不确定', '100M', '200M', '300M', '500M', '1000M'];
const PAINS = ['例行测速', '速度跑不满', '游戏跳 Ping', '视频卡顿', '偶发断流'];
const GAUGE_STOPS_DL = [0, 10, 30, 50, 100, 200, 300, 500, 1000];
const GAUGE_STOPS_UL = [0, 5, 10, 20, 30, 50, 100, 200, 500];

function mapValueToGaugeRatio(val, stops) {
  const v = Math.max(0, Number(val) || 0);
  const lastIdx = stops.length - 1;
  if (v <= stops[0]) return 0;
  if (v >= stops[lastIdx]) return 1;
  for (let i = 1; i <= lastIdx; i++) {
    if (v <= stops[i]) {
      const span = stops[i] - stops[i - 1];
      const frac = span > 0 ? (v - stops[i - 1]) / span : 0;
      return (i - 1 + frac) / lastIdx;
    }
  }
  return 1;
}

function vibrate(type) {
  try {
    if (wx.vibrateShort) wx.vibrateShort({ type: type || 'light' });
  } catch (e) {}
}

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

function nowHHMM() {
  const d = new Date();
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

function nowDateTime() {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    pad2(d.getMonth() + 1) +
    '-' +
    pad2(d.getDate()) +
    ' ' +
    pad2(d.getHours()) +
    ':' +
    pad2(d.getMinutes())
  );
}

function scoreToLevel(score) {
  if (score >= 80) return 'good';
  if (score >= 55) return 'warn';
  return 'bad';
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// Token-aware text wrapper: keeps numbers/units/ASCII tokens (e.g. "33%", "743.1", "Mbps") intact
function wrapCanvasText(ctx, text, maxWidth, maxLines) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  if (!raw) return [];
  const tokens = raw.match(/[A-Za-z0-9.+_%/-]+|\s|./g) || [];
  const lines = [];
  let current = '';
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const next = current + tok;
    if (ctx.measureText(next).width > maxWidth && current.trim()) {
      lines.push(current.trim());
      if (lines.length >= maxLines) {
        let last = lines[maxLines - 1];
        while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) {
          last = last.slice(0, -1);
        }
        lines[maxLines - 1] = last + '…';
        return lines;
      }
      current = tok === ' ' ? '' : tok;
    } else {
      current = next;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines.slice(0, maxLines);
}

function loadCanvasLocalImage(canvas, src) {
  return new Promise(function (resolve) {
    let settled = false;
    function done(img) {
      if (settled) return;
      settled = true;
      resolve(img || null);
    }
    const timer = setTimeout(function () {
      done(null);
    }, 2500);

    function trySrc(path, allowFallback) {
      const img = canvas.createImage();
      img.onload = function () {
        clearTimeout(timer);
        done(img);
      };
      img.onerror = function () {
        if (allowFallback && wx.getImageInfo) {
          wx.getImageInfo({
            src: src,
            success: function (info) {
              if (info && info.path && info.path !== path) {
                trySrc(info.path, false);
              } else {
                clearTimeout(timer);
                done(null);
              }
            },
            fail: function () {
              clearTimeout(timer);
              done(null);
            },
          });
        } else {
          clearTimeout(timer);
          done(null);
        }
      };
      img.src = path;
    }

    trySrc(src, true);
  });
}

function computeHistorySummary(list) {
  if (!list || list.length < 2) return '';
  let maxDown = 0;
  let minDown = 1e9;
  for (let i = 0; i < list.length; i++) {
    const d = Number(list[i].down) || 0;
    if (d > maxDown) maxDown = d;
    if (d < minDown) minDown = d;
  }
  if (maxDown <= 0) return '';
  const diffPct = Math.round(((maxDown - minDown) / maxDown) * 100);
  return '最高 ' + maxDown + 'M vs 最低 ' + minDown + 'M（落差 ' + diffPct + '%）';
}

function createIdleKpi() {
  return {
    singleVal: '—',
    singleUnit: '',
    singleSub: '待测',
    singleReady: false,
    upVal: '—',
    upUnit: '',
    upSub: '待测',
    upReady: false,
    pingVal: '—',
    pingUnit: '',
    pingSub: '待测',
    pingReady: false,
    loadVal: '—',
    loadUnit: '',
    loadSub: '待测',
    loadReady: false,
  };
}

function createIdleCheckItems() {
  return [
    { id: 'ping', name: '空闲延迟与丢包', desc: '测国内边缘真实 RTT，排查抖动丢包', state: 'idle', status: '待测' },
    { id: 'single', name: '单线程下载', desc: '揪出微丢包、伪千兆与单流掉速', state: 'idle', status: '待测' },
    { id: 'multi', name: '6 路并发下载', desc: '测清宽带真实应用层吞吐上限', state: 'idle', status: '待测' },
    { id: 'up', name: '并发上传与 Bufferbloat', desc: '满载排队延迟与 4 大场景评级', state: 'idle', status: '待测' },
  ];
}

function buildLiveCheckItems(stage, live) {
  const items = createIdleCheckItems();
  const order = { ping: 0, single: 1, multi: 2, up: 3 };
  const curIdx = order[stage] !== undefined ? order[stage] : -1;
  for (let i = 0; i < items.length; i++) {
    if (i < curIdx) {
      items[i].state = 'done';
      if (i === 0 && live.idleAvg !== undefined) items[i].status = live.idleAvg + ' ms';
      else if (i === 1 && live.singleDown !== undefined) items[i].status = live.singleDown + ' M';
      else if (i === 2 && live.down !== undefined) items[i].status = live.down + ' M';
      else items[i].status = '已完成';
    } else if (i === curIdx) {
      items[i].state = 'active';
      items[i].status = '检测中';
    }
  }
  return items;
}

Page({
  data: {
    activeTab: 'speed',
    rooms: ROOMS,
    plans: PLANS,
    pains: PAINS,
    brands: ROUTER_BRANDS,
    quickRules: QUICK_RULES,
    selectedBrandId: ROUTER_BRANDS[0].id,
    activeBrand: ROUTER_BRANDS[0],
    adUnitId: AD_UNIT_ID,

    currentRoom: '当前位置',
    currentPlan: '不确定',
    currentPain: '例行测速',
    mode: 'fast',

    wifiInfo: {
      isConnected: true,
      networkType: 'wifi',
      checked: false,
      is24G: false,
      bandTag: '',
      headline: '检测当前联网方式中...',
      subline: '点击开始测速后自动识别 2.4G / 5G 频段',
    },

    testing: false,
    hasResult: false,
    moreOpen: false,
    posterBusy: false,
    gaugeText: '0.0',
    gaugeUnit: 'Mbps',
    statusText: '点一下，测清真实下载、单线程、上传与 Bufferbloat 延迟',
    progressPct: 0,
    waveCaption: '实时吞吐曲线 · 点击开始测速后绘制',
    kpi: createIdleKpi(),
    checkItems: createIdleCheckItems(),

    vm: null,
    wifi24Banner: '',
    history: [],
    historySummary: '',
  },

  onLoad() {
    this._runner = null;
    this._timeline = [];
    this._lastMetrics = null;
    this._wifiRaw = null;
    this._livePartial = {};
    this._waveInitToken = 0;
    this._waveRetryTimer = null;
    this._gaugeInitToken = 0;
    this._gaugeRetryTimer = null;
    this._gaugeNode = null;
    this._gaugeSize = null;
    this._gaugeAnimTimer = null;
    this._gaugeState = {
      stage: 'idle',
      displayVal: 0,
      targetVal: 0,
      readout: '0.0',
      unit: 'Mbps',
      tag: '准备就绪',
      pulsePhase: 0,
    };

    let history = [];
    try {
      const stored = wx.getStorageSync(HISTORY_STORAGE_KEY);
      if (Array.isArray(stored)) history = stored.slice(0, 6);
    } catch (e) {}

    this.setData({
      history: history,
      historySummary: computeHistorySummary(history),
    });

    this.refreshNetworkType();
  },

  onReady() {
    this.scheduleGaugeDraw(0);
    this.scheduleWaveDraw(0);
  },

  onUnload() {
    if (this._runner) {
      this._runner.abort();
      this._runner = null;
    }
    if (this._waveRetryTimer) {
      clearTimeout(this._waveRetryTimer);
      this._waveRetryTimer = null;
    }
    if (this._gaugeRetryTimer) {
      clearTimeout(this._gaugeRetryTimer);
      this._gaugeRetryTimer = null;
    }
    this.stopGaugeAnim();
  },

  refreshNetworkType() {
    const self = this;
    getNetworkSummary().then(function (net) {
      const type = net.networkType || 'unknown';
      const labelMap = {
        wifi: '当前已连 Wi-Fi',
        '5g': '当前使用 5G 移动网络',
        '4g': '当前使用 4G 移动网络',
        none: '当前无网络连接',
      };
      const headline = labelMap[type] || '当前联网：' + type.toUpperCase();
      const subline =
        type === 'wifi'
          ? '开始测速时自动识别 2.4G / 5G 频段与信号'
          : '测家庭宽带/路由器请先连上家中 Wi-Fi';
      self._wifiRaw = { networkType: type };
      self.setData({
        wifiInfo: {
          isConnected: net.isConnected,
          networkType: type,
          checked: false,
          is24G: false,
          bandTag: type === 'wifi' ? 'Wi-Fi' : type !== 'none' ? type.toUpperCase() : '',
          headline: headline,
          subline: subline,
        },
      });
    });
  },

  detectWifiBand(silent) {
    const self = this;
    inspectConnectedWifi().then(function (info) {
      if (!info || !info.ok) {
        if (!silent) {
          wx.showToast({
            title: info && info.reason ? info.reason : '未读取到 Wi-Fi 频段',
            icon: 'none',
            duration: 2200,
          });
        }
        return;
      }
      self._wifiRaw = {
        networkType: 'wifi',
        ssid: info.ssid,
        bssidShort: info.bssidShort,
        band: info.band,
        bandLabel: info.bandLabel,
        is24G: info.is24G,
        signalText: info.signalText,
      };
      const headline = info.ssid || '已连 Wi-Fi';
      const subParts = [];
      if (info.bandLabel) subParts.push(info.bandLabel);
      if (info.signalText) subParts.push('信号 ' + info.signalText);
      if (info.bssidShort) subParts.push('AP ' + info.bssidShort);
      self.setData({
        wifiInfo: {
          isConnected: true,
          networkType: 'wifi',
          checked: true,
          is24G: info.is24G,
          bandTag: info.band || 'Wi-Fi',
          headline: headline,
          subline: subParts.join(' · ') || '已自动识别当前 Wi-Fi 连接',
        },
      });
      if (self._lastMetrics) self.applyMetricsToView(self._lastMetrics, false);
    });
  },

  onInspectWifi() {
    vibrate('light');
    this.detectWifiBand(false);
  },

  onSwitchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (!tab || tab === this.data.activeTab) return;
    vibrate('light');
    if (tab !== 'speed') {
      this.stopGaugeAnim();
      this._gaugeNode = null;
    }
    this.setData({ activeTab: tab });
    if (tab === 'speed') {
      this.scheduleGaugeDraw(0);
      this.scheduleWaveDraw(0);
    }
  },

  onSelectRoom(e) {
    const room = e.currentTarget.dataset.room;
    if (!room || this.data.testing) return;
    vibrate('light');
    this.setData({ currentRoom: room });
  },

  onSelectMode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (!mode || this.data.testing) return;
    vibrate('light');
    this.setData({ mode: mode });
  },

  onToggleMore() {
    this.setData({ moreOpen: !this.data.moreOpen });
  },

  onSelectPlan(e) {
    const plan = e.currentTarget.dataset.plan;
    if (!plan) return;
    vibrate('light');
    this.setData({ currentPlan: plan });
    if (this._lastMetrics) this.applyMetricsToView(this._lastMetrics, false);
  },

  onSelectPain(e) {
    const pain = e.currentTarget.dataset.pain;
    if (!pain) return;
    vibrate('light');
    this.setData({ currentPain: pain });
  },

  onSelectBrand(e) {
    const id = e.currentTarget.dataset.id;
    let found = ROUTER_BRANDS[0];
    for (let i = 0; i < ROUTER_BRANDS.length; i++) {
      if (ROUTER_BRANDS[i].id === id) {
        found = ROUTER_BRANDS[i];
        break;
      }
    }
    vibrate('light');
    this.setData({ selectedBrandId: found.id, activeBrand: found });
  },

  onClearHistory() {
    vibrate('light');
    try {
      wx.removeStorageSync(HISTORY_STORAGE_KEY);
    } catch (e) {}
    this.setData({ history: [], historySummary: '' });
  },

  onToggleTest() {
    if (this.data.testing) {
      if (this._runner) {
        this._runner.abort();
        this._runner = null;
      }
      this.stopGaugeAnim();
      this.updateGaugeDisplay({ stage: 'idle', targetVal: 0, readout: '0.0', unit: 'Mbps', tag: '已停止' });
      this.setData({
        testing: false,
        gaugeUnit: 'Mbps',
        statusText: '已手动停止测速，可随时重新开始',
      });
      return;
    }

    vibrate('medium');
    if (this._runner) {
      this._runner.abort();
      this._runner = null;
    }
    this._timeline = [];
    this._livePartial = {};
    // Force fresh Canvas 2D handle resolution on every test start (prevents iOS stale node after wx:if re-layout)
    this._gaugeNode = null;
    const runner = createSpeedRunner();
    this._runner = runner;
    const room = this.data.currentRoom;
    const mode = this.data.mode;
    const self = this;

    this.updateGaugeDisplay({ stage: 'ping', targetVal: 0, readout: '...', unit: 'ms', tag: '延迟探测' });
    this.setData({
      testing: true,
      progressPct: 5,
      gaugeText: '...',
      gaugeUnit: 'ms',
      statusText: '[' + room + '] 正在连通测速节点...',
      waveCaption: '实时吞吐曲线（采集准备中）',
      kpi: createIdleKpi(),
      checkItems: buildLiveCheckItems('ping', {}),
    });
    this.scheduleWaveDraw(0);

    runner
      .run({
        mode: mode,
        room: room,
        onUpdate: function (ev) {
          if (self._runner !== runner) return;
          self._timeline = ev.timeline || [];
          const live = self._livePartial;
          let kpiChanged = false;
          if (ev.partial) {
            if (ev.partial.idleAvg !== undefined) {
              live.idleAvg = ev.partial.idleAvg;
              live.lossPct = ev.partial.lossPct;
              kpiChanged = true;
            }
            if (ev.partial.singleDown !== undefined) {
              live.singleDown = ev.partial.singleDown;
              kpiChanged = true;
            }
            if (ev.partial.down !== undefined) {
              live.down = ev.partial.down;
              kpiChanged = true;
            }
            if (ev.partial.dlLoadedDelta !== undefined) {
              live.dlLoadedDelta = ev.partial.dlLoadedDelta;
              live.dlLoadedCount = ev.partial.dlLoadedCount;
              kpiChanged = true;
            }
          }
          if (ev.stage === 'up' && ev.liveMbps > 0) {
            live.upLive = ev.liveMbps;
            kpiChanged = true;
          }

          const patch = {
            progressPct: ev.pct,
            statusText: '[' + room + '] ' + ev.label,
            checkItems: buildLiveCheckItems(ev.stage, live),
          };
          if (kpiChanged) {
            const nextKpi = createIdleKpi();
            if (live.singleDown !== undefined) {
              nextKpi.singleVal = String(live.singleDown);
              nextKpi.singleUnit = 'M';
              nextKpi.singleSub = live.down > 0 ? '占 ' + Math.min(100, Math.round((live.singleDown / live.down) * 100)) + '%' : '已完成';
              nextKpi.singleReady = true;
            }
            if (live.upLive !== undefined) {
              nextKpi.upVal = String(live.upLive);
              nextKpi.upUnit = 'M';
              nextKpi.upSub = '压测中';
              nextKpi.upReady = true;
            }
            if (live.idleAvg !== undefined) {
              nextKpi.pingVal = String(live.idleAvg);
              nextKpi.pingUnit = 'ms';
              nextKpi.pingSub = '丢包 ' + (live.lossPct || 0) + '%';
              nextKpi.pingReady = true;
            }
            if (live.dlLoadedCount > 0) {
              nextKpi.loadVal = '+' + live.dlLoadedDelta;
              nextKpi.loadUnit = 'ms';
              nextKpi.loadSub = '下载负载';
              nextKpi.loadReady = true;
            }
            patch.kpi = nextKpi;
          }
          if (ev.stage === 'ping' && Number(ev.liveMs) > 0) {
            const msTxt = Number(ev.liveMs).toFixed(0);
            patch.gaugeText = msTxt;
            patch.gaugeUnit = 'ms';
            self.updateGaugeDisplay({ stage: 'ping', targetVal: 0, readout: msTxt, unit: 'ms', tag: '空闲延迟' });
          } else if (ev.stage !== 'ping' && Number(ev.liveMbps) > 0) {
            const spd = Number(ev.liveMbps);
            const spdTxt = spd.toFixed(1);
            patch.gaugeText = spdTxt;
            patch.gaugeUnit = 'Mbps';
            const stageTag =
              ev.stage === 'single' ? '单流下载' : ev.stage === 'multi' ? '6 路并发' : '并发上传';
            self.updateGaugeDisplay({ stage: ev.stage, targetVal: spd, readout: spdTxt, unit: 'Mbps', tag: stageTag });
            patch.waveCaption =
              ev.stage === 'single'
                ? '单流下载 ' + ev.liveMbps + ' Mbps'
                : ev.stage === 'multi'
                  ? '多线下载 ' + ev.liveMbps + ' Mbps'
                  : '并发上传 ' + ev.liveMbps + ' Mbps';
          } else if (ev.stage === 'up' && Number(ev.liveMbps) <= 0) {
            // Smoothly swing dial needle back toward 0 when transitioning from download -> upload
            self.updateGaugeDisplay({ stage: 'up', targetVal: 0, readout: '...', unit: 'Mbps', tag: '准备上传' });
          }
          self.setData(patch);
          if (self._timeline.length > 1) self.scheduleWaveDraw(0);
        },
      })
      .then(function (res) {
        if (self._runner !== runner) return;
        self._runner = null;
        if (!res || res.aborted) return;
        self._timeline = res.timeline || [];
        self._lastMetrics = res.metrics;
        self._lastMeta = {
          totalMB: res.totalMB || 0,
          domainError: res.domainError || '',
          testedAt: nowDateTime(),
          regionLabel: res.networkMeta && res.networkMeta.regionLabel ? res.networkMeta.regionLabel : '',
          province: res.networkMeta && res.networkMeta.province ? res.networkMeta.province : '',
          isp: res.networkMeta && res.networkMeta.isp ? res.networkMeta.isp : '',
          usedSelfHostedUpload: Boolean(res.usedSelfHostedUpload),
        };
        if (res.domainError && res.metrics.down <= 0) {
          wx.showToast({
            title: '请确认微信后台已保存 downloadFile 合法域名',
            icon: 'none',
            duration: 3000,
          });
        }
        self.applyMetricsToView(res.metrics, true);
        self.scheduleWaveDraw(0);
        // Inspect Wi-Fi band after measurement finishes so OS Wi-Fi scan never causes ping jitter spikes
        if (self.data.wifiInfo && self.data.wifiInfo.networkType === 'wifi' && !self.data.wifiInfo.checked) {
          self.detectWifiBand(true);
        }

        // Async anonymized report to blend real national/provincial percentile (never blocks UI)
        if (res.metrics && res.metrics.down > 0 && self.data.vm) {
          reportSpeedSample({
            down: res.metrics.down,
            singleDown: res.metrics.singleDown,
            up: res.metrics.up,
            idleAvg: res.metrics.idleAvg,
            loadedDelta: res.metrics.worstLoadDelta,
            score: self.data.vm.score,
            diag: res.diag || '',
          }).then(function (rep) {
            if (!rep || !rep.ok || !self.data.vm) return;
            const nextBeat = typeof rep.beatPct === 'number' ? rep.beatPct : self.data.vm.beatPct;
            const nextRegion = rep.regionLabel || self.data.vm.regionLabel || '';
            if (nextBeat !== self.data.vm.beatPct || nextRegion !== self.data.vm.regionLabel) {
              self.setData({
                'vm.beatPct': nextBeat,
                'vm.regionLabel': nextRegion,
              });
            }
          });
        }
      })
      .catch(function () {
        if (self._runner !== runner) return;
        self._runner = null;
        self.stopGaugeAnim();
        self.updateGaugeDisplay({ stage: 'idle', targetVal: 0, readout: '0.0', unit: 'Mbps', tag: '测速中断' });
        self.setData({
          testing: false,
          gaugeUnit: 'Mbps',
          statusText: '测速异常中断，请检查网络或确认小程序合法域名已配置',
        });
      });
  },

  applyMetricsToView(m, saveHistory) {
    const planMbps = parsePlanMbps(this.data.currentPlan);
    const effDelta = calcEffectiveLoadDelta(m);
    const grade = calcGrade(effDelta, Boolean(m.loadedTimedOut));
    const score = calcScore(m, planMbps);
    const rank = getRankInfo(score);
    const beatPct = calcBeatPct(m.down);
    const movieSec = calcMovieSeconds(m.down, 1);
    const scenes = evaluateScenes(m);
    const verdict = interpret(m, {
      isMobile: true,
      currentPlan: this.data.currentPlan,
      metaInfo: {},
    });
    const isHighScore = score >= 85 && verdict.level === 'good';
    const regionLabel = this._lastMeta && this._lastMeta.regionLabel ? this._lastMeta.regionLabel : '';

    const wifi24Banner =
      this._wifiRaw && this._wifiRaw.is24G && m.down < 110
        ? '硬件频段实锤：手机当前正连接在 2.4 GHz（' +
          this._wifiRaw.bandLabel +
          '），物理上限通常仅 40–70 Mbps。建议关闭路由器「双频合一」并手动切到 5G 频段。'
        : '';

    const totalMB = this._lastMeta && this._lastMeta.totalMB ? this._lastMeta.totalMB : 0;
    const statusText =
      m.down <= 0 && m.lossPct >= 50
        ? '[' + m.room + '] 探针全部超时，疑似断网或合法域名未配置'
        : rank.title + ' · ' + score + ' 分 · 击败全国 ' + beatPct + '%' + (totalMB > 0 ? '（实传 ' + totalMB + ' MB）' : '');

    let nextHistory = this.data.history;
    if (saveHistory && m.down > 0) {
      const entry = {
        id: Date.now(),
        room: m.room,
        down: m.down,
        up: m.up,
        idleAvg: m.idleAvg,
        gradeLetter: grade.letter,
        gradeLevel: grade.level,
        bandTag: this._wifiRaw && this._wifiRaw.band ? this._wifiRaw.band : '',
        time: nowHHMM(),
      };
      nextHistory = [entry].concat(this.data.history).slice(0, 6);
      try {
        wx.setStorageSync(HISTORY_STORAGE_KEY, nextHistory);
      } catch (e) {}
    }

    const dlPeak = this.computePeakForPhases(['single', 'multi']);
    const ulPeak = this.computePeakForPhases(['up']);
    const finalDown = Number(m.down || 0);
    // Re-resolve Canvas handle after result cards mount so iOS never freezes on a detached node
    this._gaugeNode = null;
    this.updateGaugeDisplay({
      stage: 'done',
      targetVal: finalDown,
      readout: finalDown.toFixed(1),
      unit: 'Mbps',
      tag: rank && rank.title ? rank.title : '实测下行',
    });

    this.setData({
      testing: false,
      hasResult: true,
      progressPct: 100,
      gaugeText: Number(m.down || 0).toFixed(1),
      gaugeUnit: 'Mbps',
      statusText: statusText,
      waveCaption: '双标尺峰值：下行 ' + dlPeak + 'M / 上行 ' + ulPeak + 'M',
      wifi24Banner: wifi24Banner,
      history: nextHistory,
      historySummary: computeHistorySummary(nextHistory),
      kpi: {
        singleVal: String(m.singleDown),
        singleUnit: 'M',
        singleSub: '占 ' + m.singleRatio + '%',
        singleReady: true,
        upVal: String(m.up),
        upUnit: 'M',
        upSub: '+' + m.ulLoadedDelta + 'ms',
        upReady: true,
        pingVal: String(m.idleAvg),
        pingUnit: 'ms',
        pingSub: '丢包 ' + m.lossPct + '%',
        pingReady: true,
        loadVal: m.loadedTimedOut ? '超时' : '+' + effDelta,
        loadUnit: m.loadedTimedOut ? '' : 'ms',
        loadSub: grade.letter + ' 级',
        loadReady: true,
      },
      vm: {
        metrics: m,
        grade: grade,
        score: score,
        scoreLevel: scoreToLevel(score),
        rank: rank,
        beatPct: beatPct,
        movieSec: movieSec,
        isHighScore: isHighScore,
        regionLabel: regionLabel,
        scenes: scenes,
        verdict: verdict,
        loadMainText: m.loadedTimedOut ? '超时' : '+' + effDelta,
      },
    });
  },

  computePeakForPhases(phases) {
    let peak = 0;
    for (let i = 0; i < this._timeline.length; i++) {
      const pt = this._timeline[i];
      if (phases.indexOf(pt.phase) !== -1 && pt.v > peak) peak = pt.v;
    }
    return Math.round(peak);
  },

  // =================================================================
  // CANVAS 2D ANIMATED SPEEDOMETER DIAL GAUGE (Industry Standard 240° Arc)
  // =================================================================
  stopGaugeAnim() {
    if (this._gaugeAnimTimer) {
      clearInterval(this._gaugeAnimTimer);
      this._gaugeAnimTimer = null;
    }
  },

  updateGaugeDisplay(next) {
    const gs = this._gaugeState;
    if (!gs) return;
    const prevStage = gs.stage;
    if (next.stage !== undefined) gs.stage = next.stage;
    if (next.targetVal !== undefined) gs.targetVal = Math.max(0, Number(next.targetVal) || 0);
    if (next.readout !== undefined) gs.readout = String(next.readout);
    if (next.unit !== undefined) gs.unit = String(next.unit);
    if (next.tag !== undefined) gs.tag = String(next.tag);

    // Reset displayVal smoothly when switching into upload scale (different max)
    if (gs.stage === 'up' && prevStage !== 'up') {
      gs.displayVal = 0;
    }

    if (this._gaugeNode && this._gaugeSize) {
      this.renderGaugeOnCanvas(this._gaugeNode, this._gaugeSize.w, this._gaugeSize.h);
      this.ensureGaugeAnimLoop();
    } else {
      this.scheduleGaugeDraw(0);
    }
  },

  ensureGaugeAnimLoop() {
    const self = this;
    if (this._gaugeAnimTimer) return;
    this._gaugeAnimTimer = setInterval(function () {
      const gs = self._gaugeState;
      if (!gs || !self._gaugeNode || !self._gaugeSize || self.data.activeTab !== 'speed') {
        self.stopGaugeAnim();
        return;
      }
      try {
        if (gs.stage === 'ping') {
          gs.pulsePhase = (gs.pulsePhase + 0.28) % (Math.PI * 2);
          self.renderGaugeOnCanvas(self._gaugeNode, self._gaugeSize.w, self._gaugeSize.h);
          return;
        }
        const diff = gs.targetVal - gs.displayVal;
        if (Math.abs(diff) <= 0.5) {
          gs.displayVal = gs.targetVal;
          self.renderGaugeOnCanvas(self._gaugeNode, self._gaugeSize.w, self._gaugeSize.h);
          self.stopGaugeAnim();
          return;
        }
        gs.displayVal += diff * 0.36;
        self.renderGaugeOnCanvas(self._gaugeNode, self._gaugeSize.w, self._gaugeSize.h);
      } catch (e) {
        self.stopGaugeAnim();
      }
    }, 66);
  },

  scheduleGaugeDraw(retryCount) {
    const attempt = retryCount || 0;
    const token = (this._gaugeInitToken || 0) + 1;
    this._gaugeInitToken = token;
    const self = this;

    const query = wx.createSelectorQuery().in(this);
    query
      .select('#gaugeCanvas')
      .fields({ node: true, size: true })
      .exec(function (res) {
        if (self._gaugeInitToken !== token) return;
        const item = res && res[0];
        if (!item || !item.node || !item.width || !item.height) {
          if (attempt < 5) {
            if (self._gaugeRetryTimer) clearTimeout(self._gaugeRetryTimer);
            self._gaugeRetryTimer = setTimeout(function () {
              self._gaugeRetryTimer = null;
              self.scheduleGaugeDraw(attempt + 1);
            }, 80);
          }
          return;
        }
        self._gaugeNode = item.node;
        self._gaugeSize = { w: item.width, h: item.height };
        self.renderGaugeOnCanvas(item.node, item.width, item.height);
        self.ensureGaugeAnimLoop();
      });
  },

  renderGaugeOnCanvas(canvas, cssW, cssH) {
    if (!canvas || !cssW || !cssH) return;
    const gs = this._gaugeState || { stage: 'idle', displayVal: 0, readout: '0.0', unit: 'Mbps', tag: '准备就绪', pulsePhase: 0 };
    let dpr = 2;
    try {
      const winInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      if (winInfo && winInfo.pixelRatio) dpr = Math.min(3, winInfo.pixelRatio);
    } catch (e) {}

    // Reset backing buffer + ctx.scale(dpr, dpr) (proven iOS WeChat Canvas 2D pattern; avoids setTransform quirks)
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    const isUp = gs.stage === 'up';
    const isPing = gs.stage === 'ping';
    const stops = isUp ? GAUGE_STOPS_UL : GAUGE_STOPS_DL;
    const ratio = isPing
      ? 0.16 + 0.12 * (0.5 + 0.5 * Math.sin(gs.pulsePhase || 0))
      : mapValueToGaugeRatio(gs.displayVal, stops);

    const cx = cssW / 2;
    const R = Math.min(cssW * 0.41, cssH * 0.52);
    const cy = R + 15;
    const startAng = (150 * Math.PI) / 180;
    const sweepAng = (240 * Math.PI) / 180;
    const endAng = startAng + sweepAng;
    const activeAng = startAng + sweepAng * Math.max(0, Math.min(1, ratio));

    // 1. Soft background arc track
    ctx.beginPath();
    ctx.arc(cx, cy, R, startAng, endAng, false);
    ctx.strokeStyle = '#eceef2';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 2. Active gradient arc (WeChat Green-Blue for DL, Warm Amber for UL)
    if (ratio > 0.004) {
      const grad = ctx.createLinearGradient(cx - R, cy + R * 0.3, cx + R, cy - R * 0.2);
      if (isUp) {
        grad.addColorStop(0, '#ffd177');
        grad.addColorStop(0.55, '#fa9d3b');
        grad.addColorStop(1, '#f07c19');
      } else {
        grad.addColorStop(0, '#10aeff');
        grad.addColorStop(0.5, '#07c160');
        grad.addColorStop(1, '#059c4d');
      }
      ctx.beginPath();
      ctx.arc(cx, cy, R, startAng, activeAng, false);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Subtle glowing halo at active arc tip
      const tipX = cx + Math.cos(activeAng) * R;
      const tipY = cy + Math.sin(activeAng) * R;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 8, 0, Math.PI * 2);
      ctx.fillStyle = isUp ? 'rgba(250,157,59,0.22)' : 'rgba(7,193,96,0.22)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tipX, tipY, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    // 3. Radial major & minor ticks + crisp scale labels inside the arc
    const segCount = stops.length - 1;
    const totalSub = segCount * 4;
    for (let t = 0; t <= totalSub; t++) {
      const frac = t / totalSub;
      const ang = startAng + sweepAng * frac;
      const isMajor = t % 4 === 0;
      const passed = frac <= ratio + 0.002 && ratio > 0.004;
      const rOut = R - 12;
      const rIn = isMajor ? R - 19 : R - 15.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      ctx.lineTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.strokeStyle = passed ? (isUp ? '#f09230' : '#07c160') : isMajor ? '#c8ced8' : '#dfe3ea';
      ctx.lineWidth = isMajor ? 1.8 : 1;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 9.5px sans-serif';
    for (let i = 0; i < stops.length; i++) {
      const frac = i / segCount;
      const ang = startAng + sweepAng * frac;
      const rLbl = R - 31;
      const lx = cx + Math.cos(ang) * rLbl;
      const ly = cy + Math.sin(ang) * rLbl;
      const passed = frac <= ratio + 0.002 && ratio > 0.004;
      ctx.fillStyle = passed ? '#333333' : '#9aa1ad';
      const lblText = stops[i] === 1000 ? '1G' : String(stops[i]);
      ctx.fillText(lblText, lx, ly);
    }

    // 4. Tapered speedometer needle + center pivot hub (always stays in upper/side arc, never covers lower readout)
    if (!isPing) {
      const needleLen = R - 42;
      const tailLen = 10;
      const cosA = Math.cos(activeAng);
      const sinA = Math.sin(activeAng);
      const perpX = -sinA;
      const perpY = cosA;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx + cosA * needleLen, cy + sinA * needleLen);
      ctx.lineTo(cx - cosA * tailLen + perpX * 3.4, cy - sinA * tailLen + perpY * 3.4);
      ctx.lineTo(cx - cosA * tailLen - perpX * 3.4, cy - sinA * tailLen - perpY * 3.4);
      ctx.closePath();
      ctx.fillStyle = isUp ? '#fa9d3b' : '#1f2937';
      ctx.fill();
      ctx.restore();

      // Pivot hub
      ctx.beginPath();
      ctx.arc(cx, cy, 7.2, 0, Math.PI * 2);
      ctx.fillStyle = isUp ? '#fa9d3b' : '#07c160';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else {
      // Subtle center pulse dot during ping stage
      const pR = 5 + 2.5 * Math.sin(gs.pulsePhase || 0);
      ctx.beginPath();
      ctx.arc(cx, cy, pR + 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(7,193,96,0.16)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#07c160';
      ctx.fill();
    }

    // 5. Crisp tabular digital readout inside the open lower bay of the 240° dial
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#191919';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText(gs.readout || '0.0', cx, cy + 54);

    // Compact unit + stage label right below readout
    const subLabel = (gs.unit || 'Mbps') + (gs.tag ? ' · ' + gs.tag : '');
    ctx.font = '600 11.5px sans-serif';
    ctx.fillStyle = isUp ? '#d97706' : gs.stage === 'done' || gs.stage === 'multi' || gs.stage === 'single' ? '#07c160' : '#888888';
    ctx.fillText(subLabel, cx, cy + 73);
  },

  // =================================================================
  // CANVAS 2D LIVE DUAL-SCALE WAVEFORM (with retry-token guard)
  // =================================================================
  scheduleWaveDraw(retryCount) {
    const attempt = retryCount || 0;
    const token = (this._waveInitToken || 0) + 1;
    this._waveInitToken = token;
    const self = this;

    const query = wx.createSelectorQuery().in(this);
    query
      .select('#waveCanvas')
      .fields({ node: true, size: true })
      .exec(function (res) {
        if (self._waveInitToken !== token) return;
        const item = res && res[0];
        if (!item || !item.node || !item.width || !item.height) {
          if (attempt < 5) {
            if (self._waveRetryTimer) clearTimeout(self._waveRetryTimer);
            self._waveRetryTimer = setTimeout(function () {
              self._waveRetryTimer = null;
              self.scheduleWaveDraw(attempt + 1);
            }, 80);
          }
          return;
        }
        self.renderWaveOnCanvas(item.node, item.width, item.height);
      });
  },

  renderWaveOnCanvas(canvas, cssW, cssH) {
    const pts = this._timeline || [];
    let dpr = 2;
    try {
      const winInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      if (winInfo && winInfo.pixelRatio) dpr = Math.min(3, winInfo.pixelRatio);
    } catch (e) {}

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    // Oscilloscope grid (light WeChat theme)
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 1;
    const gridRows = [0.25, 0.5, 0.75];
    for (let g = 0; g < gridRows.length; g++) {
      ctx.beginPath();
      ctx.moveTo(0, cssH * gridRows[g]);
      ctx.lineTo(cssW, cssH * gridRows[g]);
      ctx.stroke();
    }

    if (pts.length < 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(7,193,96,0.38)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(8, cssH * 0.68);
      ctx.lineTo(cssW - 8, cssH * 0.68);
      ctx.stroke();
      ctx.restore();
      return;
    }

    let dlMax = 10;
    let ulMax = 10;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].phase === 'up') {
        if (pts[i].v > ulMax) ulMax = pts[i].v;
      } else if (pts[i].v > dlMax) {
        dlMax = pts[i].v;
      }
    }
    dlMax *= 1.15;
    ulMax *= 1.15;

    const padX = 6;
    const padY = 10;
    const usableW = Math.max(10, cssW - padX * 2);
    const usableH = Math.max(10, cssH - padY * 2);
    const colors = { single: '#10aeff', multi: '#07c160', up: '#fa9d3b' };

    let prevPhase = '';
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const x = padX + (i / Math.max(1, pts.length - 1)) * usableW;
      const scaleMax = pt.phase === 'up' ? ulMax : dlMax;
      const y = cssH - padY - Math.min(1, Math.max(0, pt.v / scaleMax)) * usableH;

      if (i === 0 || pt.phase !== prevPhase) {
        if (i > 0) ctx.stroke();
        if (i > 0 && pt.phase !== prevPhase) {
          ctx.save();
          ctx.strokeStyle = 'rgba(0,0,0,0.14)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(x, 4);
          ctx.lineTo(x, cssH - 4);
          ctx.stroke();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.strokeStyle = colors[pt.phase] || '#07c160';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
      prevPhase = pt.phase;
    }
    ctx.stroke();
  },

  // =================================================================
  // COPY REPORT (CHAT vs AGENT), POSTER SHARE/SAVE & WECHAT SHARE
  // =================================================================
  copyReportWithAudience(audience, toastMsg, durationMs) {
    if (!this._lastMetrics || !this.data.vm) return;
    vibrate('light');
    const vm = this.data.vm;
    const report = buildMiniProgramReport(this._lastMetrics, vm.verdict, vm.grade, vm.score, {
      audience: audience,
      currentPlan: this.data.currentPlan,
      currentPain: this.data.currentPain,
      wifiInfo: this._wifiRaw,
      history: this.data.history,
      testedAt: this._lastMeta && this._lastMeta.testedAt ? this._lastMeta.testedAt : nowDateTime(),
    });
    wx.setClipboardData({
      data: report,
      success: function () {
        wx.showToast({ title: toastMsg, icon: 'none', duration: durationMs || 2800 });
      },
    });
  },

  onCopyChatReport() {
    this.copyReportWithAudience('chat', '已复制！可直接发给豆包、DeepSeek、元宝等对话 AI', 2800);
  },

  onCopyAgentReport() {
    this.copyReportWithAudience('agent', '已复制！发给豆包工作 / Codex / Antigravity / DeepSeek Harness 等', 3400);
  },

  renderPosterTempFile(loadingTitle, onReady) {
    if (!this._lastMetrics || !this.data.vm || this.data.posterBusy) return;
    vibrate('medium');
    this.setData({ posterBusy: true });
    wx.showLoading({ title: loadingTitle || '生成测速结果图...', mask: true });

    const self = this;
    const vm = this.data.vm;
    const m = this._lastMetrics;

    function finishBusy() {
      wx.hideLoading();
      self.setData({ posterBusy: false });
    }

    const query = wx.createSelectorQuery().in(this);
    query
      .select('#posterCanvas')
      .fields({ node: true, size: true })
      .exec(function (res) {
        if (!res || !res[0] || !res[0].node) {
          finishBusy();
          wx.showToast({ title: '画布初始化失败，请重试', icon: 'none' });
          return;
        }
        const canvas = res[0].node;
        const W = 750;
        const H = 1140;
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        // Clean WeChat Light Canvas Background
        ctx.fillStyle = '#f3f5f4';
        ctx.fillRect(0, 0, W, H);

        // Main White Card (Compact & Friction-Free: no timestamp/location/default plan clutter)
        drawRoundedRect(ctx, 32, 32, 686, 832, 28);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#e6e8eb';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Top WeChat Green-to-Blue Accent Strip clipped inside main card
        ctx.save();
        drawRoundedRect(ctx, 32, 32, 686, 832, 28);
        ctx.clip();
        const topGrad = ctx.createLinearGradient(32, 32, 718, 32);
        topGrad.addColorStop(0, '#07c160');
        topGrad.addColorStop(1, '#10aeff');
        ctx.fillStyle = topGrad;
        ctx.fillRect(32, 32, 686, 10);
        ctx.restore();

        // Minimal Brand Header Row
        ctx.beginPath();
        ctx.arc(74, 88, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#07c160';
        ctx.fill();

        ctx.fillStyle = '#191919';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('路由WiFi测速工具', 94, 98);

        // Optional real region/ISP pill on the right (only shown when genuinely detected)
        if (vm.regionLabel) {
          ctx.font = '21px sans-serif';
          const rw = ctx.measureText(vm.regionLabel).width + 28;
          drawRoundedRect(ctx, 686 - rw, 68, rw, 38, 19);
          ctx.fillStyle = '#f3f5f7';
          ctx.fill();
          ctx.fillStyle = '#576b95';
          ctx.fillText(vm.regionLabel, 686 - rw + 14, 94);
        }

        // Subtle Divider
        ctx.strokeStyle = '#f0f1f3';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(64, 126);
        ctx.lineTo(686, 126);
        ctx.stroke();

        // Hero Score + Game Rank + Beat National Percentile
        const rankColor = vm.score >= 80 ? '#07c160' : vm.score >= 55 ? '#e68a00' : '#fa5151';
        const scoreStr = String(vm.score);
        ctx.fillStyle = rankColor;
        ctx.font = 'bold 118px sans-serif';
        ctx.fillText(scoreStr, 62, 250);
        const sw = ctx.measureText(scoreStr).width;

        ctx.fillStyle = '#999999';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('/ 100', 62 + sw + 12, 244);

        // Right-side Rank & Percentile Pills aligned cleanly next to big score
        const pillStartX = Math.max(296, 62 + sw + 106);
        const rankTitle = vm.rank && vm.rank.title ? vm.rank.title : '网速王者';
        ctx.font = 'bold 25px sans-serif';
        const rankW = ctx.measureText(rankTitle).width + 38;
        drawRoundedRect(ctx, pillStartX, 158, rankW, 46, 23);
        ctx.fillStyle = rankColor;
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(rankTitle, pillStartX + 19, 190);

        const beatText = '击败全国 ' + (vm.beatPct || 50) + '% 家庭';
        ctx.font = 'bold 23px sans-serif';
        const beatW = ctx.measureText(beatText).width + 32;
        drawRoundedRect(ctx, pillStartX, 214, beatW, 40, 20);
        ctx.fillStyle = vm.score >= 80 ? 'rgba(7,193,96,0.12)' : vm.score >= 55 ? 'rgba(250,157,59,0.14)' : 'rgba(250,81,81,0.12)';
        ctx.fill();
        ctx.fillStyle = vm.score >= 80 ? '#06ad56' : vm.score >= 55 ? '#d97706' : '#e03e3e';
        ctx.fillText(beatText, pillStartX + 16, 241);

        // Intuitive Highlight Subtitle (360-style movie time for good net; concise issue for weak net)
        const subBanner =
          vm.verdict.level === 'good' && vm.movieSec > 0
            ? '下载 1GB 高清电影仅需 ' + vm.movieSec + ' 秒 · 满载流畅度 ' + vm.grade.letter + ' 级'
            : vm.verdict.lamp + ' · 建议优化路由器设置后复测冲段位';
        ctx.fillStyle = '#555555';
        ctx.font = '23px sans-serif';
        ctx.fillText(subBanner, 64, 300);

        // 4 Core Metric Boxes (WeChat Clean Light Cards)
        const gradeFg =
          vm.grade.level === 'good' ? '#06ad56' : vm.grade.level === 'warn' ? '#d97706' : '#e03e3e';
        const boxes = [
          {
            label: '国内 6 路下载',
            val: m.down + ' Mbps',
            sub: '单线程 ' + m.singleDown + ' Mbps',
            valColor: '#191919',
          },
          {
            label: '实测上传速率',
            val: m.up + ' Mbps',
            sub: '上传负载 +' + m.ulLoadedDelta + ' ms',
            valColor: '#191919',
          },
          {
            label: '空闲延迟 / 抖动',
            val: m.idleAvg + ' ms',
            sub: '抖动 ' + m.idleJitter + ' ms · 丢包 ' + m.lossPct + '%',
            valColor: '#191919',
          },
          {
            label: '满载延迟表现',
            val: vm.grade.letter + ' 级',
            sub: m.loadedTimedOut ? '高负载探测超时' : '负载增幅 ' + vm.loadMainText + ' ms',
            valColor: gradeFg,
          },
        ];
        for (let i = 0; i < boxes.length; i++) {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const bx = 64 + col * 322;
          const by = 334 + row * 168;
          drawRoundedRect(ctx, bx, by, 300, 148, 18);
          ctx.fillStyle = '#f7f8fa';
          ctx.fill();
          ctx.strokeStyle = '#eceef1';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = '#888888';
          ctx.font = '21px sans-serif';
          ctx.fillText(boxes[i].label, bx + 22, by + 40);
          ctx.fillStyle = boxes[i].valColor;
          ctx.font = 'bold 38px sans-serif';
          ctx.fillText(boxes[i].val, bx + 22, by + 94);
          ctx.fillStyle = '#666666';
          ctx.font = '20px sans-serif';
          ctx.fillText(boxes[i].sub, bx + 22, by + 128);
        }

        // Bottom Section of Main Card:
        // Good network -> 4-scene all-green showcase; Weak/Fault network -> concise mobile-friendly finding
        if (vm.verdict.level === 'good') {
          drawRoundedRect(ctx, 64, 686, 6, 24, 3);
          ctx.fillStyle = '#07c160';
          ctx.fill();
          ctx.fillStyle = '#191919';
          ctx.font = 'bold 25px sans-serif';
          ctx.fillText('日常 4 大高频场景实测体验', 82, 707);

          const scenes = vm.scenes || [];
          const scW = 144;
          const scGap = 15;
          for (let si = 0; si < Math.min(4, scenes.length); si++) {
            const sc = scenes[si];
            const sx = 64 + si * (scW + scGap);
            const sy = 730;
            const scGood = sc.level === 'good';
            drawRoundedRect(ctx, sx, sy, scW, 102, 16);
            ctx.fillStyle = scGood ? 'rgba(7,193,96,0.08)' : 'rgba(250,157,59,0.1)';
            ctx.fill();
            ctx.strokeStyle = scGood ? 'rgba(7,193,96,0.24)' : 'rgba(250,157,59,0.28)';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            ctx.fillStyle = '#555555';
            ctx.font = '21px sans-serif';
            const nw = ctx.measureText(sc.name).width;
            ctx.fillText(sc.name, sx + (scW - nw) / 2, sy + 40);

            ctx.fillStyle = scGood ? '#06ad56' : '#d97706';
            ctx.font = 'bold 27px sans-serif';
            const tw = ctx.measureText(sc.text).width;
            ctx.fillText(sc.text, sx + (scW - tw) / 2, sy + 80);
          }
        } else {
          drawRoundedRect(ctx, 64, 686, 6, 24, 3);
          ctx.fillStyle = rankColor;
          ctx.fill();
          ctx.fillStyle = '#191919';
          ctx.font = 'bold 25px sans-serif';
          ctx.fillText('核心发现与优化建议', 82, 707);

          ctx.fillStyle = '#333333';
          ctx.font = '22px sans-serif';
          const headLines = wrapCanvasText(ctx, vm.verdict.head || '', 620, 2);
          for (let hl = 0; hl < headLines.length; hl++) {
            ctx.fillText(headLines[hl], 64, 742 + hl * 32);
          }

          const rawStep = vm.verdict.steps && vm.verdict.steps[0] ? vm.verdict.steps[0] : '建议结合路由器调优指南逐项复测。';
          drawRoundedRect(ctx, 64, 790, 622, 54, 14);
          ctx.fillStyle = 'rgba(7,193,96,0.08)';
          ctx.fill();
          ctx.fillStyle = '#067a3e';
          ctx.font = '20px sans-serif';
          const stepLines = wrapCanvasText(ctx, '建议：' + rawStep, 590, 1);
          if (stepLines[0]) ctx.fillText(stepLines[0], 80, 824);
        }

        // Bottom Standalone Mini Program Code Card (WeChat Official QR)
        drawRoundedRect(ctx, 32, 886, 686, 222, 28);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#e6e8eb';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Left Text Block
        drawRoundedRect(ctx, 64, 920, 124, 34, 17);
        ctx.fillStyle = 'rgba(7,193,96,0.12)';
        ctx.fill();
        ctx.fillStyle = '#07c160';
        ctx.font = 'bold 19px sans-serif';
        ctx.fillText('微信小程序', 78, 944);

        ctx.fillStyle = '#191919';
        ctx.font = 'bold 30px sans-serif';
        ctx.fillText('路由WiFi测速工具', 64, 994);

        ctx.fillStyle = '#07c160';
        ctx.font = 'bold 23px sans-serif';
        ctx.fillText('长按识别小程序码 · 测测你家啥段位', 64, 1034);

        ctx.fillStyle = '#888888';
        ctx.font = '19px sans-serif';
        ctx.fillText('真实带宽 · 2.4G/5G 识别 · 路由调优', 64, 1070);

        // Right Official Mini Program Code Container (Pure White Quiet Zone)
        drawRoundedRect(ctx, 508, 906, 182, 182, 20);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#eceef1';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        loadCanvasLocalImage(canvas, '/assets/wxacode.jpg').then(function (qrImg) {
          if (qrImg) {
            ctx.drawImage(qrImg, 517, 915, 164, 164);
          } else {
            ctx.fillStyle = '#999999';
            ctx.font = '20px sans-serif';
            ctx.fillText('微信搜一搜', 548, 990);
            ctx.fillText('路由WiFi测速', 536, 1020);
          }

          wx.canvasToTempFilePath({
            canvas: canvas,
            fileType: 'png',
            destWidth: W,
            destHeight: H,
            success: function (out) {
              onReady(out.tempFilePath, finishBusy);
            },
            fail: function () {
              finishBusy();
              wx.showToast({ title: '图片生成失败，请重试', icon: 'none' });
            },
          });
        });
      });
  },

  // 1-tap share crisp result card via native WeChat image share menu
  onSharePoster() {
    this.renderPosterTempFile('生成测速结果图...', function (tempFilePath, finishBusy) {
      finishBusy();
      if (wx.showShareImageMenu) {
        wx.showShareImageMenu({
          path: tempFilePath,
          needShowEntrance: true,
          entrancePath: '/pages/index/index',
          fail: function (err) {
            const msg = err && err.errMsg ? String(err.errMsg) : '';
            if (/cancel/i.test(msg)) return;
            wx.previewImage({ urls: [tempFilePath] });
          },
        });
      } else {
        wx.previewImage({ urls: [tempFilePath] });
      }
    });
  },

  onSavePoster() {
    this.renderPosterTempFile('保存高清测速图...', function (tempFilePath, finishBusy) {
      wx.saveImageToPhotosAlbum({
        filePath: tempFilePath,
        success: function () {
          finishBusy();
          wx.showToast({ title: '已保存到相册', icon: 'success' });
        },
        fail: function () {
          finishBusy();
          wx.previewImage({ urls: [tempFilePath] });
        },
      });
    });
  },

  onShareAppMessage() {
    if (this._lastMetrics && this.data.vm) {
      const m = this._lastMetrics;
      const vm = this.data.vm;
      const rankTitle = vm.rank && vm.rank.title ? vm.rank.title : '网速测速';
      return {
        title:
          '【' +
          rankTitle +
          ' · ' +
          vm.score +
          '分】下载 ' +
          m.down +
          'M · 上传 ' +
          m.up +
          'M · 击败全国 ' +
          vm.beatPct +
          '% 家庭，测测你家啥段位',
        path: '/pages/index/index',
      };
    }
    return {
      title: '路由WiFi测速工具 · 测测你家是网速王者还是倔强青铜',
      path: '/pages/index/index',
    };
  },

  onShareTimeline() {
    return {
      title: '路由WiFi测速工具 · 家庭网络测速与路由器调优助手',
    };
  },
});
