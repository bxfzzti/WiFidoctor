// WiFidoctor WeChat Mini Program main page.
// Strictly ES2018 (no ?? or ?.), lean setData, Canvas 2D retry-token init.

const {
  calcGrade,
  calcScore,
  evaluateScenes,
  interpret,
  parsePlanMbps,
} = require('../../utils/logic.js');
const { AD_UNIT_ID } = require('../../utils/endpoints.js');
const { ROUTER_BRANDS, QUICK_RULES, buildMiniProgramReport } = require('../../utils/router-guide.js');
const {
  getNetworkSummary,
  inspectConnectedWifi,
  createSpeedRunner,
} = require('../../utils/speed-engine.js');

const HISTORY_STORAGE_KEY = 'wfd_mp_history_v1';
const ROOMS = ['当前位置', '客厅', '卧室', '书房', '卫生间'];
const PLANS = ['不确定', '100M', '200M', '300M', '500M', '1000M'];
const PAINS = ['例行体检', '速度跑不满', '游戏跳 Ping', '视频卡顿', '偶发断流'];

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
    { id: 'multi', name: '8 路并发下载', desc: '测清宽带真实应用层吞吐上限', state: 'idle', status: '待测' },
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
    currentPain: '例行体检',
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
    this.setData({ activeTab: tab });
    if (tab === 'speed') {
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
      this.setData({
        testing: false,
        statusText: '已手动停止测速，可随时重新开始',
      });
      return;
    }

    vibrate('medium');
    // Auto-detect connected Wi-Fi band/SSID/signal on explicit user test start (WeChat privacy compliant)
    if (this.data.wifiInfo && this.data.wifiInfo.networkType === 'wifi') {
      this.detectWifiBand(true);
    }
    this._timeline = [];
    this._livePartial = {};
    const runner = createSpeedRunner();
    this._runner = runner;
    const room = this.data.currentRoom;
    const mode = this.data.mode;
    const self = this;

    this.setData({
      testing: true,
      progressPct: 5,
      gaugeText: '0.0',
      statusText: '[' + room + '] 正在初始化国内 8 路并发测速...',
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
          if (ev.stage !== 'ping') {
            patch.gaugeText = Number(ev.liveMbps || 0).toFixed(1);
            patch.waveCaption =
              ev.stage === 'single'
                ? '单流下载 ' + ev.liveMbps + ' Mbps'
                : ev.stage === 'multi'
                  ? '多线下载 ' + ev.liveMbps + ' Mbps'
                  : '并发上传 ' + ev.liveMbps + ' Mbps';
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
      })
      .catch(function () {
        if (self._runner !== runner) return;
        self._runner = null;
        self.setData({
          testing: false,
          statusText: '测速异常中断，请检查网络或确认小程序合法域名已配置',
        });
      });
  },

  applyMetricsToView(m, saveHistory) {
    const planMbps = parsePlanMbps(this.data.currentPlan);
    const grade = calcGrade(m.worstLoadDelta, Boolean(m.loadedTimedOut));
    const score = calcScore(m, planMbps);
    const scenes = evaluateScenes(m);
    const verdict = interpret(m, {
      isMobile: true,
      currentPlan: this.data.currentPlan,
      metaInfo: {},
    });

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
        : '[' + m.room + '] 实测完成' + (totalMB > 0 ? ' · 已传输 ' + totalMB + ' MB 真实有效载荷' : '');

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

    this.setData({
      testing: false,
      hasResult: true,
      progressPct: 100,
      gaugeText: Number(m.down || 0).toFixed(1),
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
        loadVal: m.loadedTimedOut ? '超时' : '+' + m.worstLoadDelta,
        loadUnit: m.loadedTimedOut ? '' : 'ms',
        loadSub: grade.letter + ' 级',
        loadReady: true,
      },
      vm: {
        metrics: m,
        grade: grade,
        score: score,
        scoreLevel: scoreToLevel(score),
        scenes: scenes,
        verdict: verdict,
        loadMainText: m.loadedTimedOut ? '超时' : '+' + m.worstLoadDelta,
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

    // Oscilloscope grid (always drawn so idle state looks like a live instrument)
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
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
      ctx.strokeStyle = 'rgba(41,151,255,0.28)';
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
    const colors = { single: '#5ac8fa', multi: '#2997ff', up: '#30d158' };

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
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(x, 4);
          ctx.lineTo(x, cssH - 4);
          ctx.stroke();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.strokeStyle = colors[pt.phase] || '#2997ff';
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
    wx.showLoading({ title: loadingTitle || '生成测速凭据图...', mask: true });

    const self = this;
    const vm = this.data.vm;
    const m = this._lastMetrics;
    const testedAt = this._lastMeta && this._lastMeta.testedAt ? this._lastMeta.testedAt : nowDateTime();
    const wifi = this._wifiRaw || {};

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
        const H = 1120;
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        // Background
        ctx.fillStyle = '#07090f';
        ctx.fillRect(0, 0, W, H);

        // Top subtle blue glow
        const grad = ctx.createRadialGradient(W * 0.5, 100, 20, W * 0.5, 160, 420);
        grad.addColorStop(0, 'rgba(41,151,255,0.22)');
        grad.addColorStop(1, 'rgba(7,9,15,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Header with exact timestamp
        ctx.fillStyle = '#2997ff';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('WiFidoctor · 网络测速结果', 52, 78);
        ctx.fillStyle = '#a1a1a6';
        ctx.font = '22px sans-serif';
        ctx.fillText('实测时间：' + testedAt + '   |   位置：' + m.room, 52, 118);

        let envLine = '宽带套餐：' + self.data.currentPlan;
        if (wifi.bandLabel) {
          envLine += '   |   频段：' + wifi.bandLabel;
          if (wifi.signalText) envLine += ' ' + wifi.signalText;
        } else if (wifi.networkType) {
          envLine += '   |   联网：' + String(wifi.networkType).toUpperCase();
        }
        ctx.fillStyle = '#8e8e93';
        ctx.font = '21px sans-serif';
        ctx.fillText(envLine.slice(0, 40), 52, 152);

        // Health Score (measured dynamically so 100 never overlaps "/ 100")
        const scoreStr = String(vm.score);
        ctx.fillStyle = vm.score >= 80 ? '#30d158' : vm.score >= 55 ? '#ff9f0a' : '#ff453a';
        ctx.font = 'bold 116px sans-serif';
        ctx.fillText(scoreStr, 52, 286);
        const sw = ctx.measureText(scoreStr).width;
        ctx.fillStyle = '#8e8e93';
        ctx.font = 'bold 30px sans-serif';
        ctx.fillText('/ 100 健康分', 52 + sw + 16, 280);

        ctx.fillStyle = '#f5f5f7';
        ctx.font = 'bold 29px sans-serif';
        ctx.fillText('Bufferbloat ' + vm.grade.letter + ' 级   ·   ' + vm.verdict.lamp, 52, 344);

        // 4 Metric Boxes
        const boxes = [
          { label: '国内 8 路下载', val: m.down + ' Mbps', sub: '单线程 ' + m.singleDown + 'M (' + m.singleRatio + '%)' },
          { label: '国内并发上传', val: m.up + ' Mbps', sub: '上传负载 +' + m.ulLoadedDelta + ' ms' },
          { label: '空闲延迟 / 抖动', val: m.idleAvg + ' ms', sub: '抖动 ' + m.idleJitter + ' ms · 丢包 ' + m.lossPct + '%' },
          { label: '高负载延迟增幅', val: m.loadedTimedOut ? '超时' : '+' + m.worstLoadDelta + ' ms', sub: '下载 +' + m.dlLoadedDelta + ' ms' },
        ];
        for (let i = 0; i < boxes.length; i++) {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const bx = 52 + col * 332;
          const by = 392 + row * 174;
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(bx, by, 314, 152);
          ctx.strokeStyle = 'rgba(255,255,255,0.14)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx, by, 314, 152);
          ctx.fillStyle = '#8e8e93';
          ctx.font = '22px sans-serif';
          ctx.fillText(boxes[i].label, bx + 24, by + 44);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 40px sans-serif';
          ctx.fillText(boxes[i].val, bx + 24, by + 98);
          ctx.fillStyle = '#aeaeb2';
          ctx.font = '20px sans-serif';
          ctx.fillText(boxes[i].sub, bx + 24, by + 132);
        }

        // Verdict & Next Action
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('核心定界结论', 52, 798);
        ctx.fillStyle = '#d1d1d6';
        ctx.font = '24px sans-serif';
        const headText = vm.verdict.head || '';
        ctx.fillText(headText.slice(0, 26), 52, 842);
        if (headText.length > 26) ctx.fillText(headText.slice(26, 54), 52, 880);

        const step0 = vm.verdict.steps && vm.verdict.steps[0] ? vm.verdict.steps[0] : '';
        ctx.fillStyle = '#8cc9ff';
        ctx.font = '22px sans-serif';
        ctx.fillText('排查建议：' + step0.slice(0, 26), 52, 936);
        if (step0.length > 26) ctx.fillText(step0.slice(26, 56), 52, 972);

        ctx.fillStyle = '#636366';
        ctx.font = '20px sans-serif';
        ctx.fillText('WiFidoctor 微信小程序 · 真实应用层测速与网络诊断', 52, 1068);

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
      return {
        title:
          '【测速结果】' +
          m.room +
          ' ↓' +
          m.down +
          'M ↑' +
          m.up +
          'M · 延迟' +
          m.idleAvg +
          'ms · Bufferbloat ' +
          vm.grade.letter +
          '级',
        path: '/pages/index/index',
      };
    }
    return {
      title: 'WiFidoctor · 几秒测清家里真实带宽、2.4G/5G 频段与 Bufferbloat 瓶颈',
      path: '/pages/index/index',
    };
  },

  onShareTimeline() {
    return {
      title: 'WiFidoctor 家庭网络测速与路由器调优助手',
    };
  },
});
