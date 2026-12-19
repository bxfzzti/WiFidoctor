// 6-brand Chinese consumer router tuning guide & symptom-to-action matrix.
// Pure ES2018 CommonJS, zero external URLs for WeChat Mini Program audit compliance.

const ROUTER_BRANDS = [
  {
    id: 'xiaomi',
    name: '小米 / Redmi',
    adminHint: '192.168.31.1 或 米家 App',
    wanPath: '常用设置 → 上网设置（核对 WAN 协商 1000M / 2.5G 与连接方式）',
    wifiPath: '常用设置 → Wi-Fi 设置（关闭双频合一测试，5G 频宽设 80MHz，信道固定 149 或 36）',
    qosPath: '高级设置 → QoS 智能限速（按实测上行的 85%–90% 设上限）',
    tip: '双频子路由若拖慢客厅手机，建议拆掉无线 Mesh 改独立 SSID 无线中继。',
  },
  {
    id: 'asus',
    name: '华硕 ASUS',
    adminHint: '192.168.50.1 或 ASUS Router App',
    wanPath: '网络地图 → 互联网状态（核对 WAN 口协商速率与 IPv6）',
    wifiPath: '无线网络 → 一般设置（5G 固定 80MHz + 信道 149）；专业设置可调漫游助手 -70 dBm',
    qosPath: 'Adaptive QoS → 带宽管理（优先游戏/视频会议，限制单设备上行）',
    tip: '华硕支持自定义漫游助手 RSSI 阈值（约 -70 dBm），最适合解决苹果手机跨房粘连。',
  },
  {
    id: 'tplink',
    name: 'TP-Link / 水星',
    adminHint: '路由器背面管理地址或 TP-Link App',
    wanPath: '路由设置 → 上网设置 / WAN 口速率状态',
    wifiPath: '无线设置 → 5G 频宽改 80MHz，关闭多频合一排查 2.4G 粘连，信道避开 52–144',
    qosPath: '终端管理 → 对网盘/NAS 设备单独设上行限速',
    tip: '易展双频无线组网时，台式机尽量用网线直插子路由网口，直接消掉第二跳无线。',
  },
  {
    id: 'huawei',
    name: '华为 / 荣耀',
    adminHint: '192.168.3.1 或 智慧生活 App',
    wanPath: '我要上网 / 路由器信息 → 核对千兆/2.5G 口协商',
    wifiPath: 'Wi-Fi 管理 → 临时关闭 5G 优选排查粘连，5G 信道固定 149、频宽 80MHz',
    qosPath: '终端管理 → 查看实时上下行排行，给高上传终端限速',
    tip: '开启“穿墙模式”同时会把双路由覆盖重叠变大，反而加剧手机不漫游，可适度降子路由发射功率。',
  },
  {
    id: 'zte',
    name: '中兴 ZTE',
    adminHint: '192.168.5.1 或 中兴智慧生活 App',
    wanPath: '网络状态 → 宽带信息 / 端口速率协商',
    wifiPath: 'Wi-Fi 设置 → 5G 频宽 80MHz，固定非 DFS 高功率信道 149',
    qosPath: '终端设备 → 实时速率排序，限制后台备份设备上行',
    tip: 'BE 系列 Wi-Fi 7 路由若遇 2.4G+5G 混合 MLO 偶发卡顿，可先关 MLO 连纯 5G 对比。',
  },
  {
    id: 'openwrt',
    name: 'OpenWrt / 软路由',
    adminHint: '192.168.1.1（LuCI 管理后台）',
    wanPath: '网络 → 接口 → WAN（核对 1000Mb/s 或 2500Mb/s 全双工）',
    wifiPath: '网络 → 无线 → 5GHz 设 HE80 / VHT80 + 信道 149（CN 国家码）',
    qosPath: 'SQM QoS（cake + piece_of_cake）：ARM 千兆路由建议下行填 0、仅限上行 85%–90%',
    tip: '千兆宽带在 ARM/MIPS 路由开启全向 SQM 会关闭 HWNAT 硬件加速导致下行腰斩，优先只控上行！',
  },
];

const QUICK_RULES = [
  {
    title: '穿墙掉速 / 偶发断流 1 分钟',
    action: '5G 频宽改 80MHz，国内优先固定信道 149（SRRC 合法上限 2W/33dBm，穿墙强于 36–48 的 200mW）；避开 DFS 雷达信道 52–144。',
  },
  {
    title: '手机总粘在 2.4GHz（40–70 Mbps）',
    action: '关闭“双频合一”拆分 5G/2.4G 独立名称；或在房间开关一次 Wi-Fi 3 秒验证是否粘连客厅主路由。',
  },
  {
    title: '游戏 460ms / 会议卡顿（Bufferbloat D/F）',
    action: '家用上行通常仅 30–50M，暂停网盘/相册/NAS 备份复测；长期解决需在路由器开启上行 85%–90% 限速。',
  },
  {
    title: '安全红线：未核实光猫前勿盲改 PPPoE',
    action: '确认光猫已改桥接且手握宽带账号密码前，绝不要把主路由从 DHCP 改为 PPPoE 拨号，避免直接断网。',
  },
];

function buildMiniProgramReport(m, verdict, grade, score, ctx) {
  const room = m.room || '当前位置';
  const plan = ctx && ctx.currentPlan ? ctx.currentPlan : '不确定';
  const pain = ctx && ctx.currentPain ? ctx.currentPain : '例行体检';
  const wifi = ctx && ctx.wifiInfo ? ctx.wifiInfo : null;
  const history = ctx && Array.isArray(ctx.history) ? ctx.history : [];
  const testedAt = ctx && ctx.testedAt ? ctx.testedAt : '';
  const audience = ctx && ctx.audience === 'agent' ? 'agent' : 'chat';

  const lines = [];
  if (audience === 'agent') {
    lines.push(
      '请用 home-network-troubleshooter (WiFidoctor) 帮我分析以下家庭网络实测数据（若未安装 Skill，请严格按：1.若具备本机终端/只读命令执行能力，先自动做一次纯只读、不改配置、不断网的本机快检——核查网卡协商100baseTX/1000baseT与接口错误帧Ierrs/Oerrs、Wi-Fi频段速率与DFS信道、系统代理与TUN、DNS耗时与IPv6黑洞、网关分段Ping，再结合下方数据下结论；2.区分百兆线/2.4G粘连/单流掉速/上行拥塞/代理分流，未核实光猫桥接和宽带账密前绝不建议改PPPoE；3.涉及物理或路由器后台操作时，每次只给1个最低成本验证动作）：'
    );
  } else {
    lines.push('【WiFidoctor 家庭网络测速报告】');
  }

  lines.push('• 位置与时间：微信小程序｜' + room + (testedAt ? '｜' + testedAt : ''));
  lines.push('• 宽带套餐与痛点：' + plan + '｜' + pain);

  if (wifi && wifi.networkType) {
    let netLine = '• 当前联网：' + wifi.networkType.toUpperCase();
    if (wifi.ssid) netLine += '（' + wifi.ssid + '）';
    if (wifi.bandLabel) netLine += '｜频段 ' + wifi.bandLabel;
    if (wifi.signalText) netLine += '｜信号 ' + wifi.signalText;
    if (wifi.bssidShort) netLine += '｜AP末位 ' + wifi.bssidShort;
    lines.push(netLine);
  }

  const bloatDesc = m.loadedTimedOut
    ? '高负载探针超时（Bufferbloat F 级）'
    : '下载负载 +' + m.dlLoadedDelta + ' ms / 上传负载 +' + m.ulLoadedDelta + ' ms（Bufferbloat ' + grade.letter + ' 级）';

  lines.push(
    '• 实测吞吐：下载 ' + m.down + ' Mbps｜单线程 ' + m.singleDown + ' Mbps（占多线 ' + m.singleRatio + '%）｜上传 ' + m.up + ' Mbps'
  );
  lines.push(
    '• 延迟与抖动：空闲 ' + m.idleAvg + ' ms（抖动 ' + m.idleJitter + ' ms，丢包 ' + m.lossPct + '%）｜' + bloatDesc
  );
  lines.push('• 健康评分：' + score + '/100｜自动定界：' + verdict.head);

  if (history.length > 1) {
    const cmp = history
      .slice(0, 5)
      .map(function (r) {
        return r.room + ' ' + r.down + 'M↑' + r.up + 'M';
      })
      .join(' vs ');
    lines.push('• 多点对比：' + cmp);
  }

  if (audience === 'chat') {
    lines.push(
      '• 请帮我：用大白话解读这份测速结果，告诉我卡顿或跑不满最可能的原因，并结合我家路由器型号，每次只给 1 个最简单的手动设置步骤（未确认光猫已桥接且有宽带账密前，不要让我改 PPPoE）。'
    );
  }
  return lines.join('\n');
}

module.exports = {
  ROUTER_BRANDS,
  QUICK_RULES,
  buildMiniProgramReport,
};
