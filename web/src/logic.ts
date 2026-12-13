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

export function calcGrade(worstDelta: number | null | undefined, loadedTimedOut = false): GradeResult {
  if (loadedTimedOut || worstDelta === null || worstDelta === undefined || !Number.isFinite(worstDelta)) {
    return { letter: "F", level: "bad", timedOut: true };
  }
  const d = Math.max(0, worstDelta);
  if (d < 5) return { letter: "A+", level: "good" };
  if (d < 15) return { letter: "A", level: "good" };
  if (d < 30) return { letter: "B", level: "good" };
  if (d < 60) return { letter: "C", level: "warn" };
  if (d < 120) return { letter: "D", level: "warn" };
  return { letter: "F", level: "bad" };
}

export function calcScore(m: SpeedMetrics, planMbps: number): number {
  if (m.down <= 0 && m.lossPct >= 50) return 0;
  if (m.down <= 0) return 5;
  let s = 100;
  if (planMbps > 0) {
    const pct = (m.down / planMbps) * 100;
    if (pct < 85) s -= Math.min(38, Math.round((85 - pct) * 0.52));
  } else if (m.down < 100) {
    s -= Math.min(35, Math.round((100 - m.down) * 0.35));
  }
  const wDelta = m.worstLoadDelta ?? m.loadedDelta ?? 0;
  if (m.loadedTimedOut) {
    s -= 28;
  } else if (wDelta > 15) {
    s -= Math.min(28, Math.round((wDelta - 15) * 0.28));
  }
  if (m.idleAvg > 35) s -= Math.min(15, Math.round((m.idleAvg - 35) * 0.2));
  if (m.idleJitter > 10) s -= Math.min(10, Math.round((m.idleJitter - 10) * 0.5));
  if (m.lossPct > 0) s -= Math.min(35, Math.round(m.lossPct * 2));
  if (m.up <= 0) s -= 12;
  else if (m.up < 6) s -= 8;
  if (m.down >= 150 && m.singleDown > 0 && m.singleRatio < 40) s -= 8;
  return Math.max(0, Math.min(100, s));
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
  const wDelta = m.worstLoadDelta ?? m.loadedDelta ?? 0;
  const bloatOk = !m.loadedTimedOut;
  const defs = [
    {
      name: "刷视频",
      ok: m.down >= 20 && m.lossPct < 5,
      warn: m.down >= 8 && m.lossPct < 15,
    },
    {
      name: "4K/投屏",
      ok: m.down >= 50 && m.idleJitter < 18 && m.lossPct < 3,
      warn: m.down >= 25 && m.lossPct < 10,
    },
    {
      name: "会议",
      ok: m.up >= 10 && bloatOk && wDelta < 55 && m.lossPct < 3,
      warn: m.up >= 3 && bloatOk && wDelta < 100 && m.lossPct < 8,
    },
    {
      name: "手游",
      ok: m.down >= 5 && m.idleAvg > 0 && m.idleAvg < 60 && m.idleJitter < 12 && bloatOk && wDelta < 45 && m.lossPct === 0,
      warn: m.down >= 2 && m.idleAvg > 0 && m.idleAvg < 120 && m.idleJitter < 22 && bloatOk && wDelta < 85 && m.lossPct < 5,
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
  const planMbps = parsePlanMbps(ctx.currentPlan);
  const planPct = planMbps > 0 ? Math.min(100, Math.round((m.down / planMbps) * 100)) : 0;

  if (m.down <= 0 || m.lossPct >= 30) {
    return {
      tag: "blocked",
      level: "bad",
      lamp: "🔴 测速异常",
      head: "连接中断或测速流被拦截",
      desc: "未能完成完整测速（丢包率 " + m.lossPct + "%），常见于断网、极弱信号死角或代理/广告拦截规则误杀。",
      bridgeTitle: "为什么还没定位到具体哪台设备卡？",
      bridgeWhy: "浏览器只能测到“能通不能通”，看不到是代理拦截了流量还是 Wi-Fi 丢包。",
      steps: [
        "先检查是否开启了全局代理或广告屏蔽插件，暂时关闭后原地再测一次。",
        "点下方「复制测速结果发给 AI 深查」，让 WiFidoctor Skill 帮你查本机网络与网关连通性。",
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
          ? "站在「" + m.room + "」关掉 Wi-Fi 切 5G 试刷 10 秒，并点「换个房间再测对比」去客厅测一次。"
          : "先把电脑移近主路由或插网线复测一次，看看速度是否立刻恢复。",
        "对比完如果还是慢，点下方「复制测速结果发给 AI 深查」，由 AI 引导做分段定位。",
      ],
    };
  }
  // 100baseTX max TCP throughput (~94.5 Mbps) * 1.06 overhead = ~100.2 Mbps; desktop/wired only
  if (!isMobile && m.down >= 86 && m.down <= 102 && (planMbps === 0 || planMbps >= 200)) {
    return {
      tag: "cap100",
      level: "warn",
      lamp: "🟡 疑似百兆墙",
      head: "速度精准卡在百兆天花板（" + m.down + " Mbps，高度疑似百兆线或百兆口）",
      desc: "实测下载 " + m.down + " Mbps、上传 " + m.up + " Mbps。这是 4 芯网线或光猫非千兆口（LAN2–4）最典型的特征。",
      bridgeTitle: "为什么网页看得出“卡百兆”，但不能直接帮你实锤？",
      bridgeWhy: "网页看不到网卡底层协商速率（是不是 100baseTX），也看不到是光猫口还是网线的问题。",
      steps: [
        "先看一眼主路由插在光猫的「千兆口 / LAN1」还是百兆口，以及网线水晶头是否 8 芯完整。",
        "点下方「复制测速结果发给 AI 深查」（或跑只读本机脚本），几秒就能确认是不是 100baseTX。",
      ],
    };
  }
  if (m.loadedTimedOut || delta >= 60 || m.idleJitter >= 20) {
    const upCulprit = !m.loadedTimedOut && ulDelta >= 60 && ulDelta > dlDelta;
    const bloatHead = m.loadedTimedOut
      ? "高负载下延迟探测全部超时（严重 Bufferbloat 拥塞）"
      : (upCulprit ? "上传阶段" : "高负载") + "延迟暴涨 +" + delta + " ms（Bufferbloat 排队卡顿）";
    const bloatDesc = m.loadedTimedOut
      ? "下载 " + m.down + " Mbps / 上传 " + m.up + " Mbps，满载时探针包全部超时，说明缓冲区排队严重，打游戏和视频会议极易卡死。"
      : "下载 " + m.down + " Mbps / 上传 " + m.up + " Mbps（下载负载 +" + dlDelta + "ms / 上传负载 +" + ulDelta + "ms）。这就是游戏 460ms、会议卡死的元凶。";
    return {
      tag: "bloat",
      level: "bad",
      lamp: "🔴 排队拥塞",
      head: bloatHead,
      desc: bloatDesc,
      bridgeTitle: "明明下载不慢，为什么打游戏和开会还是卡？",
      bridgeWhy: "家用宽带上行通常只有 30–50 Mbps，只要有一台设备在传文件，就会把全屋排队拖垮。",
      steps: [
        "先检查家里有没有设备正在上传 iCloud 相册、网盘或 NAS 备份，暂停后原地再测一次。",
        "如果暂停后依然高抖动，点下方「复制测速结果发给 AI 深查」，按路由器型号配置上行 QoS / SQM 限速。",
      ],
    };
  }
  if (m.up <= 0) {
    return {
      tag: "upload_failed",
      level: "warn",
      lamp: "🟡 上传受阻",
      head: "下载正常（" + m.down + " Mbps），但上传测试未通过（0 Mbps）",
      desc: "下行吞吐正常，但上行 POST 压测全部失败，常见于浏览器去广告插件/代理拦截，或路由器上行链路异常。",
      bridgeTitle: "怎么 10 秒确认是「浏览器拦截」还是「真没上行」？",
      bridgeWhy: "部分广告过滤规则会拦截第三方 POST 端点，需对比独立测速站或关闭拦截插件验证。",
      steps: [
        "临时关闭浏览器广告拦截/代理插件再测一次，或打开中科大 test.ustc.edu.cn 核对真实上行。",
        "若中科大同样无上行，点下方「复制测速结果发给 AI 深查」排查光猫与宽带线路。",
      ],
    };
  }
  if (m.up < 6) {
    return {
      tag: "upload_low",
      level: "warn",
      lamp: "🟡 上行偏低",
      head: "下载 " + m.down + " Mbps，但上传仅 " + m.up + " Mbps（疑似上行限速或弱信号）",
      desc: "当前空闲延迟 " + m.idleAvg + " ms、负载增幅 +" + delta + " ms，主要瓶颈在极低的上行带宽（常见于隔墙弱信号或运营商 5M PCDN 限速）。",
      bridgeTitle: "怎么区分是「隔墙信号差」还是「运营商锁死 5M 上行」？",
      bridgeWhy: "如果贴近主路由或插网线直连光猫后上传依然精准锁死在 5 Mbps，基本可实锤运营商 PCDN 误限速。",
      steps: [
        isMobile
          ? "站到主路由旁 1 米内复测一次；若贴脸上传立刻恢复，则是穿墙衰减而非宽带限速。"
          : "暂停网盘/NAS 上传并用网线直连光猫复测，若仍锁死 5 Mbps，直接让 AI 生成运营商申诉证据单。",
        "点下方「复制测速结果发给 AI 深查」，获取对应品牌的路由器优化或报修证据单。",
      ],
    };
  }
  if (isMobile && m.down <= 68 && (planMbps === 0 || planMbps >= 100)) {
    return {
      tag: "wifi24",
      level: "warn",
      lamp: "🟡 疑似 2.4GHz",
      head: "手机在「" + m.room + "」仅跑 " + m.down + " Mbps，疑似粘在 2.4GHz 或穿墙衰减",
      desc: "下载 " + m.down + " Mbps / 上传 " + m.up + " Mbps。双频合一穿墙后，手机极易掉到 2.4GHz 或死连客厅主路由不肯漫游。",
      bridgeTitle: "怎么不花钱先验证是不是“手机粘连”？",
      bridgeWhy: "很多手机（尤其 iPhone）到卧室后仍死死连着客厅路由器，网页没法直接帮你切频段。",
      steps: [
        "站在「" + m.room + "」把手机 Wi-Fi 关掉等 3 秒再打开，然后点「再测一次」看速度有没有翻倍。",
        "如果依然只有几十兆，点下方「换个房间再测对比」去客厅测一次，再让 AI 判断是否拆双频合一。",
      ],
    };
  }
  if (m.down >= 150 && m.singleDown > 0 && m.singleRatio < 35) {
    return {
      tag: "single_drop",
      level: "warn",
      lamp: "🟡 单流掉速",
      head: "多线程跑满 " + m.down + " Mbps，但单线程跌到 " + m.singleDown + " Mbps（仅占 " + m.singleRatio + "%）",
      desc: "跑分看着高但单连接看剧/加载慢，常见于微丢包、伪千兆网卡错误帧（Ierrs/Oerrs）、Windows TCP 调优被禁或单流限速。",
      bridgeTitle: "为什么多线程很高、单线程却很慢？",
      bridgeWhy: "哪怕只有千分之一丢包或接触不良错误帧，都会把单条 TCP 流窗口打回谷底，靠多连接才勉强撑高总跑分。",
      steps: [
        "点下方「复制测速结果发给 AI 深查」，让本地快检核对接口错误帧（Ierrs/Oerrs）和 Windows TCP Auto-Tuning 状态。",
        "若使用 Type-C 扩展坞或较老网线，可临时拔插或换线后原地复测对比单线程占比。",
      ],
    };
  }
  if (planMbps >= 300 && planPct < 45) {
    return {
      tag: "plan_low",
      level: "warn",
      lamp: "🟡 套餐未跑满 (" + planPct + "%)",
      head: planMbps + "M 宽带实测仅 " + m.down + " Mbps（达标率 " + planPct + "%）",
      desc: "虽然刷普通视频够用，但相对你的 " + planMbps + "M 套餐明显缩水（上传 " + m.up + " Mbps），常见于无线回程折半、80/160MHz 频宽或网线/端口降速。",
      bridgeTitle: "怎么区分是「手机/Wi-Fi 无线天花板」还是「路由器/光猫没跑满」？",
      bridgeWhy: "千兆宽带隔一堵墙 Wi-Fi 跑到 200–450M 常见，但如果站在主路由旁仍不到套餐一半，就要查链路协商了。",
      steps: [
        isMobile
          ? "走到主路由旁 1 米内再点「再测一次」，确认贴脸 Wi-Fi 能跑多少。"
          : "点下方「复制测速结果发给 AI 深查」，自动跑本机只读快检核对物理协商、Wi-Fi 频宽与代理分流。",
        "若贴脸仍跑不满，检查路由 WAN 口协商与光猫千兆口。",
      ],
    };
  }
  const planTag =
    planMbps > 0
      ? planPct >= 75
        ? "🟢 套餐满速 (" + planPct + "%)"
        : "🟢 体验流畅 (" + planPct + "%)"
      : "🟢 速度达标";
  const planDesc = planMbps > 0 ? "，达标率 " + planPct + "%" : "";
  return {
    tag: "ok",
    level: "good",
    lamp: planTag,
    head: "当前网络表现良好（下载 " + m.down + " Mbps" + planDesc + " / 上传 " + m.up + " Mbps）",
    desc:
      "在「" +
      m.room +
      "」测得空闲延迟 " +
      m.idleAvg +
      " ms、下载/上传负载增幅 +" +
      dlDelta +
      "/+" +
      ulDelta +
      " ms，足以流畅支持 4K 视频、会议与手游" +
      (proxy ? "（检测到出口为非大陆/代理节点，本页受系统分流规则影响，如需核验纯宽带请关闭代理复测）" : "") +
      "。",
    bridgeTitle: "测速正常但平时还是觉得卡？可能是以下 2 种局部问题",
    bridgeWhy: "整体带宽健康时，卡顿往往只出现在特定房间，或者特定软件（如 NAS / 远程桌面 / 个别海外站点）。",
    steps: [
      "如果是卧室/卫生间卡：点「换个房间再测对比」，到卡顿房间再按一次就能看出掉速比例。",
      "如果只有某个软件或内网 NAS 卡：点下方「复制测速结果发给 AI 深查」，查 DNS、IPv6 黑洞与 QUIC/代理规则。",
    ],
  };
}
