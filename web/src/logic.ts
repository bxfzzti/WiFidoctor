export interface SpeedMetrics {
  room: string;
  down: number;
  singleDown: number;
  singleRatio: number;
  up: number;
  idleAvg: number;
  idleJitter: number;
  loadedAvg: number;
  loadedMax: number;
  dlLoadedDelta: number;
  ulLoadedDelta: number;
  worstLoadDelta: number;
  loadedDelta: number;
  loadedTimedOut?: boolean;
  dlLoadedCount?: number;
  ulLoadedCount?: number;
  lossPct: number;
}

export interface MetaContext {
  country?: string;
  asOrganization?: string;
}

export interface InterpretContext {
  isMobile: boolean;
  currentPlan: string;
  metaInfo?: MetaContext;
}

export interface GradeResult {
  letter: string;
  level: "good" | "warn" | "bad";
  timedOut?: boolean;
}

export interface RankInfo {
  title: string;
  tier: "king" | "star" | "diamond" | "platinum" | "gold" | "bronze";
  level: "good" | "warn" | "bad";
}

export interface SceneItem {
  name: string;
  level: "good" | "warn" | "bad";
  text: string;
}

export interface VerdictResult {
  tag: string;
  level: "good" | "warn" | "bad";
  lamp: string;
  head: string;
  desc: string;
  bridgeTitle: string;
  bridgeWhy: string;
  steps: string[];
}

export const PROXY_AS_RE =
  /Cloudflare|Amazon|Google|DigitalOcean|Linode|Vultr|Choopa|Hetzner|OVH|Oracle|Fastly|Alibaba.*US|Tencent.*Singapore|DMIT|Bandwagon|Misaka/i;

export function parsePlanMbps(p: string | null | undefined): number {
  if (!p || p === "不确定") return 0;
  const num = parseInt(p, 10);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function interpolateAnchors(val: number, anchors: Array<[number, number]>): number {
  const x = Math.max(0, Number(val) || 0);
  if (x <= anchors[0][0]) return anchors[0][1];
  const last = anchors[anchors.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < anchors.length; i++) {
    const [x0, y0] = anchors[i - 1];
    const [x1, y1] = anchors[i];
    if (x <= x1) {
      const t = (x - x0) / Math.max(0.0001, x1 - x0);
      return y0 + t * (y1 - y0);
    }
  }
  return last[1];
}

// Effective loaded latency delta:
// Prioritize true upstream bufferbloat (ulLoadedDelta); discount high-throughput (>=300 Mbps)
// Wi-Fi airtime saturation slightly so gigabit wireless downloads are not unfairly penalized.
export function calcEffectiveLoadDelta(m: SpeedMetrics): number {
  const dl = Math.max(0, Number(m.dlLoadedDelta ?? m.loadedDelta ?? 0) || 0);
  const ul = Math.max(0, Number(m.ulLoadedDelta ?? 0) || 0);
  const dlWeight = m.down >= 300 ? 0.65 : 1.0;
  return +Math.max(ul, dl * dlWeight).toFixed(1);
}

// Aligned with Waveform official Bufferbloat grade thresholds:
// A+ <=5ms, A <=30ms, B <=60ms, C <=200ms, D <=400ms, F >400ms
export function calcGrade(worstDelta: number | null | undefined, loadedTimedOut = false): GradeResult {
  if (loadedTimedOut || worstDelta === null || worstDelta === undefined || !Number.isFinite(worstDelta)) {
    return { letter: "F", level: "bad", timedOut: true };
  }
  const d = Math.max(0, worstDelta);
  if (d <= 5) return { letter: "A+", level: "good" };
  if (d <= 30) return { letter: "A", level: "good" };
  if (d <= 60) return { letter: "B", level: "good" };
  if (d <= 200) return { letter: "C", level: "warn" };
  if (d <= 400) return { letter: "D", level: "warn" };
  return { letter: "F", level: "bad" };
}

// Zero-plan-input 4-dimension logarithmic positive scoring model (0-100):
// - Download capacity (55 pts): log-like curve anchored on China broadband distribution
// - Upload capacity (15 pts): calibrated for China ISP 30M/50M/100M asymmetric tiers
// - Idle latency, jitter & packet loss (15 pts)
// - Loaded responsiveness / anti-bufferbloat (15 pts): aligned with Waveform scale
export function calcScore(m: SpeedMetrics, planMbps: number): number {
  if (m.down <= 0 && m.lossPct >= 50) return 0;
  if (m.down <= 0) return 5;

  // 1. Download capacity (55 pts)
  const dlScore = interpolateAnchors(m.down, [
    [0, 0],
    [10, 10],
    [25, 18],
    [50, 27],
    [100, 35],
    [200, 42],
    [300, 46],
    [500, 50],
    [750, 53.5],
    [900, 55],
  ]);

  // 2. Upload capacity (15 pts: 30M->13, 50M->14.5, 80M+->15)
  const ulScore =
    m.up <= 0
      ? 0
      : interpolateAnchors(m.up, [
          [0, 0],
          [3, 3],
          [6, 5.5],
          [15, 10],
          [30, 13],
          [50, 14.5],
          [80, 15],
        ]);

  // 3. Idle latency (9 pts) + Jitter (3 pts) + Packet loss (3 pts) = 15 pts
  const pingScore = interpolateAnchors(m.idleAvg, [
    [0, 9],
    [25, 9],
    [45, 7.5],
    [70, 5.5],
    [120, 2.5],
    [200, 0],
  ]);
  const jitterScore = interpolateAnchors(m.idleJitter, [
    [0, 3],
    [5, 3],
    [12, 2],
    [25, 0.5],
    [40, 0],
  ]);
  const lossScore = m.lossPct <= 0 ? 3 : Math.max(0, 3 - m.lossPct * 0.8);

  // 4. Loaded responsiveness (15 pts, aligned with Waveform thresholds)
  let loadScore = 0;
  if (!m.loadedTimedOut) {
    const effDelta = calcEffectiveLoadDelta(m);
    loadScore = interpolateAnchors(effDelta, [
      [0, 15],
      [30, 15],
      [60, 12.5],
      [120, 8],
      [200, 4],
      [400, 1],
      [600, 0],
    ]);
  }

  let total = dlScore + ulScore + pingScore + jitterScore + lossScore + loadScore;

  // Severe packet loss or total loaded probe timeout penalty (never let broken connections score high)
  if (m.loadedTimedOut) {
    total -= 12;
  }
  if (m.lossPct > 2) {
    total -= Math.min(35, (m.lossPct - 2) * 1.6);
  }
  // True single-stream anomaly only when absolute single-stream speed is also genuinely slow (<100 Mbps)
  if (m.down >= 150 && m.singleDown > 0 && m.singleDown < 100 && m.singleRatio < 35) {
    total -= 6;
  }
  // Optional mild nudge only if user explicitly selected a high plan and got less than half
  if (planMbps >= 300) {
    const pct = (m.down / planMbps) * 100;
    if (pct < 45) total -= Math.min(6, Math.round((45 - pct) * 0.15));
  }

  return Math.max(0, Math.min(100, Math.round(total)));
}

export function getRankInfo(score: number): RankInfo {
  const s = Number(score) || 0;
  if (s >= 95) return { title: "网速王者", tier: "king", level: "good" };
  if (s >= 88) return { title: "极速星耀", tier: "star", level: "good" };
  if (s >= 80) return { title: "丝滑钻石", tier: "diamond", level: "good" };
  if (s >= 70) return { title: "稳健铂金", tier: "platinum", level: "good" };
  if (s >= 55) return { title: "倔强黄金", tier: "gold", level: "warn" };
  return { title: "倔强青铜", tier: "bronze", level: "bad" };
}

// National fixed-broadband percentile prior (MIIT / Broadband Development Alliance ~120 Mbps avg)
export function calcBeatPct(downMbps: number): number {
  const raw = interpolateAnchors(downMbps, [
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
  ]);
  return Math.max(1, Math.min(99, Math.round(raw)));
}

export function calcMovieSeconds(downMbps: number, sizeGB = 1): number {
  const d = Number(downMbps) || 0;
  if (d <= 0.1) return 0;
  const mbPerSec = d / 8;
  const totalMB = sizeGB * 1024;
  return Math.max(1, Math.round(totalMB / mbPerSec));
}

export function evaluateScenes(m: SpeedMetrics): SceneItem[] {
  if (m.down <= 0 || m.lossPct >= 30) {
    return [
      { name: "刷视频", level: "bad", text: "易卡" },
      { name: "4K/投屏", level: "bad", text: "易卡" },
      { name: "会议", level: "bad", text: "易卡" },
      { name: "手游", level: "bad", text: "易卡" },
    ];
  }
  const effDelta = calcEffectiveLoadDelta(m);
  const bloatOk = !m.loadedTimedOut;
  const defs = [
    {
      name: "刷视频",
      ok: m.down >= 20 && m.lossPct < 5,
      warn: m.down >= 8 && m.lossPct < 15,
    },
    {
      name: "4K/投屏",
      // 4K video / casting relies on sustained bandwidth and low loss; player buffers absorb moderate HTTP jitter
      ok: m.down >= 50 && m.idleJitter < 45 && m.lossPct < 5,
      warn: m.down >= 25 && m.lossPct < 12,
    },
    {
      name: "会议",
      ok: m.up >= 10 && bloatOk && effDelta < 85 && m.lossPct < 3,
      warn: m.up >= 3 && bloatOk && effDelta < 160 && m.lossPct < 8,
    },
    {
      name: "手游",
      // Mini Program HTTP HEAD jitter includes ~5-8ms app-layer bridge noise; calibrate accordingly
      ok: m.down >= 5 && m.idleAvg > 0 && m.idleAvg < 60 && m.idleJitter < 20 && bloatOk && effDelta < 75 && m.lossPct === 0,
      warn: m.down >= 2 && m.idleAvg > 0 && m.idleAvg < 120 && m.idleJitter < 40 && bloatOk && effDelta < 150 && m.lossPct < 5,
    },
  ];
  return defs.map((it) => ({
    name: it.name,
    level: it.ok ? "good" : it.warn ? "warn" : "bad",
    text: it.ok ? "流畅" : it.warn ? "勉强" : "易卡",
  }));
}

export function interpret(m: SpeedMetrics, ctx: InterpretContext): VerdictResult {
  const isMobile = Boolean(ctx.isMobile);
  const metaInfo = ctx.metaInfo || {};
  const proxy =
    (Boolean(metaInfo.country) && metaInfo.country !== "CN") || PROXY_AS_RE.test(metaInfo.asOrganization || "");
  const dlDelta = m.dlLoadedDelta ?? m.loadedDelta ?? 0;
  const ulDelta = m.ulLoadedDelta ?? 0;
  const delta = m.worstLoadDelta ?? Math.max(dlDelta, ulDelta);
  const effDelta = calcEffectiveLoadDelta(m);
  const planMbps = parsePlanMbps(ctx.currentPlan);
  const planPct = planMbps > 0 ? Math.min(100, Math.round((m.down / planMbps) * 100)) : 0;

  if (m.down <= 0 || m.lossPct >= 30) {
    return {
      tag: "blocked",
      level: "bad",
      lamp: "🔴 测速异常",
      head: "连接中断或测速流被拦截",
      desc: "未能完成完整测速（丢包率 " + m.lossPct + "%），常见于断网、极弱信号死角或代理规则拦截。",
      bridgeTitle: "为什么还没定位到具体哪台设备卡？",
      bridgeWhy: "单次测速只能确认连通异常，看不到是代理拦截了流量还是 Wi-Fi 丢包。",
      steps: [
        "先检查是否开启了全局代理或拦截插件，暂时关闭后原地再测一次。",
        "点下方「复制给 AI 帮我修」，让 AI 逐步排查本机网络与路由器状态。",
      ],
    };
  }
  if (m.down < 15 || m.idleAvg >= 150) {
    return {
      tag: "weak",
      level: "bad",
      lamp: "🔴 明显卡顿",
      head: "信号死角或严重拥塞（下载 " + m.down + " Mbps / 上传 " + m.up + " Mbps）",
      desc: "在「" + m.room + "」这个速率下，刷视频、开会或手游都会明显转圈掉线。",
      bridgeTitle: "怎么 10 秒分清是「房间信号差」还是「宽带坏了」？",
      bridgeWhy: "单靠一个点位的数据还不能判断问题出在卧室穿墙，还是整条宽带出了问题。",
      steps: [
        isMobile
          ? "切到客厅主路由旁复测一次，看看速度是否立刻回升。"
          : "先把电脑移近主路由或插网线复测一次，看看速度是否立刻恢复。",
        "对比完如果还是慢，复制测速数据交给 AI 做分段定位与调优。",
      ],
    };
  }
  // 100baseTX max TCP throughput (~94.5 Mbps), desktop/wired only
  if (!isMobile && m.down >= 86 && m.down <= 102 && (planMbps === 0 || planMbps >= 200)) {
    return {
      tag: "cap100",
      level: "warn",
      lamp: "🟡 疑似百兆墙",
      head: "速度精准卡在百兆天花板（" + m.down + " Mbps，高度疑似百兆线或百兆口）",
      desc: "实测下载 " + m.down + " Mbps、上传 " + m.up + " Mbps。这是 4 芯网线或光猫非千兆口（LAN2–4）最典型的特征。",
      bridgeTitle: "为什么看得出“卡百兆”，但需要进一步核实？",
      bridgeWhy: "需要核对网卡底层协商速率（是不是 100baseTX）和光猫网口位置。",
      steps: [
        "先检查主路由是否插在光猫的「千兆口 / LAN1」，以及网线水晶头是否 8 芯完整。",
        "复制测速数据交给 AI，按路由器品牌获取进一步核对步骤。",
      ],
    };
  }
  // Aligned with Waveform severe queue bloating (upstream >= 80ms or effective >= 100ms or heavy jitter)
  if (m.loadedTimedOut || ulDelta >= 80 || effDelta >= 100 || m.idleJitter >= 25) {
    const upCulprit = !m.loadedTimedOut && ulDelta >= 80 && ulDelta >= dlDelta;
    const bloatHead = m.loadedTimedOut
      ? "高负载下延迟探测全部超时（严重 Bufferbloat 拥塞）"
      : (upCulprit ? "上传满载" : "高负载") + "延迟暴涨 +" + (upCulprit ? ulDelta : delta) + " ms（排队拥塞导致卡顿）";
    const bloatDesc = m.loadedTimedOut
      ? "下载 " + m.down + " Mbps / 上传 " + m.up + " Mbps，满载时探针全部超时，打游戏和视频会议极易卡顿。"
      : "下载 " + m.down + " Mbps / 上传 " + m.up + " Mbps（下载负载 +" + dlDelta + "ms / 上传负载 +" + ulDelta + "ms），高负载排队是游戏 460ms 与会议卡顿的常见元凶。";
    return {
      tag: "bloat",
      level: "bad",
      lamp: "🔴 排队拥塞",
      head: bloatHead,
      desc: bloatDesc,
      bridgeTitle: "明明下载不慢，为什么打游戏和开会还是卡？",
      bridgeWhy: "家用宽带上行通常只有 30–50 Mbps，只要有一台设备在上传备份，就会把全屋排队拖垮。",
      steps: [
        "先检查家里有没有设备正在上传云相册、网盘或 NAS 备份，暂停后原地复测。",
        "复制测速结果交给 AI，按你家路由器品牌配置上行 QoS / SQM 智能限速。",
      ],
    };
  }
  if (m.up <= 0) {
    return {
      tag: "upload_failed",
      level: "warn",
      lamp: "🟡 上传受阻",
      head: "下载正常（" + m.down + " Mbps），但上传测试未通过（0 Mbps）",
      desc: "下行吞吐正常，但上行压测未收到有效响应，常见于代理规则拦截或路由器上行链路异常。",
      bridgeTitle: "怎么 10 秒确认是「拦截」还是「真没上行」？",
      bridgeWhy: "临时关闭代理后原地复测一次即可快速区分。",
      steps: [
        "临时关闭代理或去广告规则后再测一次，核对真实上行速率。",
        "若依然无上行，复制数据交给 AI 排查光猫与宽带线路。",
      ],
    };
  }
  if (m.up < 6) {
    return {
      tag: "upload_low",
      level: "warn",
      lamp: "🟡 上行偏低",
      head: "下载 " + m.down + " Mbps，但上传仅 " + m.up + " Mbps（疑似上行限速或弱信号）",
      desc: "当前空闲延迟 " + m.idleAvg + " ms，主要瓶颈在偏低的上行带宽（常见于隔墙弱信号或运营商 5M 上行限速）。",
      bridgeTitle: "怎么区分是「隔墙信号差」还是「运营商 5M 上行限速」？",
      bridgeWhy: "贴近主路由复测即可实锤：贴脸恢复就是穿墙衰减，贴脸仍锁死 5M 则是线路限速。",
      steps: [
        isMobile
          ? "站到主路由旁 1 米内复测一次，确认是否因穿墙衰减导致上行偏低。"
          : "暂停网盘上传并用网线直连光猫复测，核对是否精准锁死在 5 Mbps。",
        "复制测速数据交给 AI，生成针对性的路由器调优或运营商报修参考。",
      ],
    };
  }
  if (isMobile && m.down <= 68 && (planMbps === 0 || planMbps >= 100)) {
    return {
      tag: "wifi24",
      level: "warn",
      lamp: "🟡 疑似 2.4GHz",
      head: "在「" + m.room + "」仅跑 " + m.down + " Mbps，疑似粘在 2.4GHz 或穿墙衰减",
      desc: "下载 " + m.down + " Mbps / 上传 " + m.up + " Mbps。双频合一穿墙后，手机极易掉到 2.4GHz，速率被物理锁在几十兆。",
      bridgeTitle: "怎么不花钱先验证是不是“手机粘连 2.4G”？",
      bridgeWhy: "把手机 Wi-Fi 关掉等 3 秒再重连，常能立刻切回 5GHz 频段。",
      steps: [
        "站在当前位置把手机 Wi-Fi 关掉等 3 秒再打开，重新测速看速率是否翻倍。",
        "复制测速数据交给 AI，按你的路由器型号关闭双频合一并调优 5G 信道。",
      ],
    };
  }
  // Only flag single-stream drop when absolute single-stream speed is also genuinely slow (<100 Mbps)
  if (m.down >= 150 && m.singleDown > 0 && m.singleDown < 100 && m.singleRatio < 35) {
    return {
      tag: "single_drop",
      level: "warn",
      lamp: "🟡 单流偏慢",
      head: "多线程跑满 " + m.down + " Mbps，但单线程仅 " + m.singleDown + " Mbps（占 " + m.singleRatio + "%）",
      desc: "多连接吞吐高但单流偏慢，常见于轻微丢包、网线/网口接触不良或路由器单流转发瓶颈。",
      bridgeTitle: "为什么多线程很高、单线程却偏慢？",
      bridgeWhy: "只要存在千分之一级别的微丢包，单条 TCP 连接窗口就会频繁回退。",
      steps: [
        "走到主路由旁原地复测一次，排查是否由无线信号干扰引起微丢包。",
        "复制测速数据交给 AI，按你的路由器型号进一步核对网线与单流转发设置。",
      ],
    };
  }
  if (planMbps >= 300 && planPct < 45) {
    return {
      tag: "plan_low",
      level: "warn",
      lamp: "🟡 套餐未跑满 (" + planPct + "%)",
      head: planMbps + "M 宽带实测仅 " + m.down + " Mbps（达标率 " + planPct + "%）",
      desc: "日常视频够用，但相对你的 " + planMbps + "M 套餐缩水明显（上传 " + m.up + " Mbps），常见于穿墙衰减、频宽设窄或网口降速。",
      bridgeTitle: "怎么区分是「穿墙衰减」还是「路由器没跑满」？",
      bridgeWhy: "贴近主路由 1 米内复测，若仍跑不到套餐一半，就需要排查 WAN 口与 5G 频宽。",
      steps: [
        isMobile
          ? "走到主路由旁 1 米内点「再测一次」，核对贴脸 5GHz 真实极限速率。"
          : "核对路由器 WAN 口是否协商在千兆，以及 Wi-Fi 5G 频宽是否开启 80/160MHz。",
        "复制测速数据交给 AI，按路由器品牌获取逐项提速参数。",
      ],
    };
  }

  const rank = getRankInfo(calcScore(m, planMbps));
  const planDesc = planMbps > 0 ? "（套餐达标率 " + planPct + "%）" : "";
  return {
    tag: "ok",
    level: "good",
    lamp: "🟢 " + rank.title,
    head: "网络表现优异：下载 " + m.down + " Mbps" + planDesc + " · 上传 " + m.up + " Mbps",
    desc:
      "实测空闲延迟 " +
      m.idleAvg +
      " ms、抖动 " +
      m.idleJitter +
      " ms、丢包 " +
      m.lossPct +
      "%，4K 投屏、视频会议与低延迟手游均可流畅运行" +
      (proxy ? "（检测到非大陆出口/代理节点，本页受系统分流规则影响，如需核验纯宽带请关闭代理复测）" : "") +
      "。",
    bridgeTitle: "整体表现优秀，还想查局部房间？",
    bridgeWhy: "客厅满速时，卧室或卫生间仍可能存在穿墙掉速，可以换个房间再测做对比。",
    steps: [
      "去卧室或书房再测一次，底部会自动生成多房间落差对比。",
      "若个别房间或软件仍感卡顿，可复制数据交给 AI 做针对性调优。",
    ],
  };
}
