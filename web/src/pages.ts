// Fill in after creating your Google AdSense account (e.g. "pub-1234567890123456")
// to activate /ads.txt and <meta name="google-adsense-account"> automatically.
export const ADSENSE_PUB_ID = "pub-1083831011008855";

export function getAdsenseMetaTag(): string {
  const pubId = ADSENSE_PUB_ID.trim();
  return /^pub-\d{16}$/.test(pubId)
    ? `<meta name="google-adsense-account" content="ca-${pubId}" />`
    : "";
}

export function buildAdsTxt(): string {
  const pubId = ADSENSE_PUB_ID.trim();
  if (/^pub-\d{16}$/.test(pubId)) {
    return `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`;
  }
  return (
    "# ads.txt for speedtest.dayai.vip (dayai.vip)\n" +
    "# Set ADSENSE_PUB_ID in src/pages.ts once assigned by Google AdSense:\n" +
    "# google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0\n"
  );
}

function legalShell(title: string, description: string, canonicalPath: string, bodyHtml: string): string {
  const adsMeta = getAdsenseMetaTag();
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <meta name="theme-color" content="#000000" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  ${adsMeta}
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
  <link rel="canonical" href="https://speedtest.dayai.vip${canonicalPath}" />
  <style>
    :root {
      --bg: #000000;
      --surface: rgba(255, 255, 255, 0.045);
      --border: rgba(255, 255, 255, 0.12);
      --text: #f5f5f7;
      --muted: #a1a1a6;
      --blue: #2997ff;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
      line-height: 1.72;
      -webkit-font-smoothing: antialiased;
    }
    a { color: var(--blue); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .nav {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgba(0, 0, 0, 0.78);
      backdrop-filter: saturate(180%) blur(20px);
      -webkit-backdrop-filter: saturate(180%) blur(20px);
      border-bottom: 1px solid var(--border);
    }
    .nav-in {
      max-width: 820px;
      margin: 0 auto;
      padding: 0 20px;
      height: 54px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--text);
      font-weight: 600;
      font-size: 15px;
    }
    .nav-links { display: flex; gap: 16px; font-size: 13.5px; }
    .nav-links a { color: var(--muted); }
    .nav-links a:hover { color: var(--text); }
    main { max-width: 820px; margin: 0 auto; padding: 48px 20px 80px; }
    .kicker { color: var(--blue); font-size: 13px; font-weight: 600; margin: 0 0 8px; }
    h1 { font-size: clamp(28px, 4.5vw, 40px); letter-spacing: -0.03em; line-height: 1.15; margin: 0 0 14px; }
    .lead { color: var(--muted); font-size: 16px; margin: 0 0 10px; }
    .updated { color: #86868b; font-size: 12.5px; margin: 0 0 32px; }
    section {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 22px 24px;
      margin-bottom: 16px;
    }
    h2 { font-size: 18.5px; margin: 0 0 10px; letter-spacing: -0.015em; }
    p, li { font-size: 14.5px; color: #d2d2d7; }
    p { margin: 0 0 10px; }
    p:last-child { margin-bottom: 0; }
    ul { margin: 6px 0 0; padding-left: 20px; }
    li { margin-bottom: 6px; }
    code {
      background: rgba(255, 255, 255, 0.08);
      padding: 1px 6px;
      border-radius: 6px;
      font-size: 13px;
    }
    footer {
      max-width: 820px;
      margin: 0 auto;
      padding: 20px 20px 44px;
      border-top: 1px solid var(--border);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      font-size: 12.5px;
      color: #86868b;
    }
    .foot-links { display: flex; flex-wrap: wrap; gap: 14px; }
  </style>
</head>
<body>
  <header class="nav">
    <div class="nav-in">
      <a class="brand" href="/">
        <img src="/icon.svg" alt="" width="22" height="22" />
        <span>WiFidoctor Speedtest</span>
      </a>
      <nav class="nav-links" aria-label="页面导航">
        <a href="/">返回测速</a>
        <a href="/about">关于</a>
        <a href="/privacy">隐私政策</a>
        <a href="https://dayai.vip/" target="_blank" rel="noopener">dayai.vip</a>
      </nav>
    </div>
  </header>
  <main>${bodyHtml}</main>
  <footer>
    <span>WiFidoctor · dayai.vip 开源家庭网络诊断工作台</span>
    <div class="foot-links">
      <a href="/">首页测速</a>
      <a href="/about">关于与联系</a>
      <a href="/privacy">隐私政策</a>
      <a href="https://dayai.vip/privacy/" target="_blank" rel="noopener">dayai.vip 总站隐私政策</a>
      <a href="https://github.com/bxfzzti/WiFidoctor" target="_blank" rel="noopener">GitHub 源码</a>
    </div>
  </footer>
</body>
</html>`;
}

export const PRIVACY_HTML = legalShell(
  "隐私政策 · WiFidoctor Speedtest (speedtest.dayai.vip)",
  "WiFidoctor Speedtest (speedtest.dayai.vip) 隐私与数据说明：无状态边缘计算、脱敏 IP、无 Cookie 统计与 Google AdSense 广告说明。",
  "/privacy",
  `
  <p class="kicker">隐私政策 · Privacy Policy</p>
  <h1>WiFidoctor 隐私与数据说明</h1>
  <p class="lead">本页面说明 speedtest.dayai.vip（dayai.vip 旗下开源家庭网络测速与诊断工作台）的数据处理边界、边缘统计与广告 Cookie 披露。</p>
  <p class="updated">最后更新日期：2026 年 12 月 16 日</p>

  <section>
    <h2>1. 无状态服务端与本地测速原则</h2>
    <p>WiFidoctor Speedtest 运行于无状态 Cloudflare Worker，无数据库、无账号系统，也不要求填写 Wi-Fi 密码或路由器后台口令。</p>
    <ul>
      <li><strong>出口识别接口 <code>/api/meta</code>：</strong>仅利用 Cloudflare 边缘请求头实时返回脱敏后的 IP（IPv4 隐藏末位为 <code>.xxx</code>，IPv6 隐藏末段为 <code>:xxxx:xxxx</code>）、地区与运营商名称，供前端判断出口归属与代理分流；服务端不将任何完整 IP 或测速结果写入持久化存储。</li>
      <li><strong>测速流量直连公共节点：</strong>实际延迟、下载、单线程与上传测试均由你的浏览器直接向公开列出的公共 CDN 节点发起，测速数据包不经本站中转或留存。</li>
    </ul>
  </section>

  <section>
    <h2>2. 匿名访问统计</h2>
    <p>本站使用 Cloudflare Web Analytics 统计聚合页面浏览量、来源、地区分布与设备类别，用于了解工具使用情况与保障可用性，不设置跨站追踪 Cookie。</p>
  </section>

  <section>
    <h2>3. 第三方广告与 Cookie 披露（Google AdSense）</h2>
    <p>为覆盖域名与边缘托管成本、保持测速站与开源工具长期免费开放，本站及主站 <a href="https://dayai.vip/" target="_blank" rel="noopener">dayai.vip</a> 在通过合规审核后可能接入 <strong>Google AdSense</strong>，仅在测速完成后的固定位置以懒加载方式展示克制的静态广告（绝不投放弹窗或干扰测速读数的遮挡广告）。</p>
    <ul>
      <li>启用后，包括 Google 在内的第三方广告供应商可能使用 Cookie 或设备标识符，根据你对本站或其他网站的既往访问记录提供与衡量广告。</li>
      <li>你可以随时在 <a href="https://adssettings.google.com" target="_blank" rel="noopener">Google 广告设置</a> 关闭个性化广告，或在 <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener">Google 隐私与条款（广告技术）</a> 查阅详细说明，也可通过浏览器设置管理或清除 Cookie。</li>
    </ul>
  </section>

  <section>
    <h2>4. 开源可审计与联系方式</h2>
    <p>本站完整 Worker 与前端源码均在 MIT License 下公开托管于 <a href="https://github.com/bxfzzti/WiFidoctor/tree/main/web" target="_blank" rel="noopener">GitHub (bxfzzti/WiFidoctor)</a>，并附有更详尽的安全边界说明 <a href="https://github.com/bxfzzti/WiFidoctor/blob/main/SECURITY.md" target="_blank" rel="noopener">SECURITY.md</a> 与 <a href="https://dayai.vip/privacy/" target="_blank" rel="noopener">dayai.vip 总站隐私政策</a>。如有疑问或反馈，请在 <a href="https://github.com/bxfzzti/WiFidoctor/issues" target="_blank" rel="noopener">GitHub Issues</a> 联系维护者。</p>
  </section>
  `,
);

export const ABOUT_HTML = legalShell(
  "关于与联系 · WiFidoctor Speedtest (speedtest.dayai.vip)",
  "关于 WiFidoctor Speedtest 与 dayai.vip：开源家庭网络多线测速、Bufferbloat 定界与 6 大品牌路由器参数调优工具介绍及联系方式。",
  "/about",
  `
  <p class="kicker">关于与联系 · About &amp; Contact</p>
  <h1>关于 WiFidoctor Speedtest</h1>
  <p class="lead">WiFidoctor 是由独立开发者 bxfzzti 维护的开源家庭网络诊断项目，隶属于 <a href="https://dayai.vip/" target="_blank" rel="noopener">dayai.vip</a> 实用工具矩阵。</p>

  <section>
    <h2>1. 我们在解决什么问题</h2>
    <p>普通网页测速往往只给一个总下载速度，却无法解释「为什么千兆宽带在卧室只有 50M」「为什么下载很快打游戏却 460ms」。WiFidoctor 将多线下载、单线程抗丢包占比、上/下行 Bufferbloat 负载延迟、本地只读诊断脚本（macOS / Windows）与 6 大品牌路由器调优方法打通为完整闭环。</p>
  </section>

  <section>
    <h2>2. 开源透明与完全可替代</h2>
    <p>本测速页与对应 AI Skill、本地只读诊断脚本全部以 MIT 协议开源于 <a href="https://github.com/bxfzzti/WiFidoctor" target="_blank" rel="noopener">github.com/bxfzzti/WiFidoctor</a>，不强制绑定本站，你可随时配合中科大测速网、Speedtest.net 或纯本地脚本使用。</p>
  </section>

  <section>
    <h2>3. 关联工具与官方联系方式</h2>
    <ul>
      <li>全部工具总站：<a href="https://dayai.vip/" target="_blank" rel="noopener">dayai.vip</a>（含 LanDesk、房贷现金流、一页纸简历、iOS GPS、团队抽签等）</li>
      <li>开发者 GitHub 主页：<a href="https://github.com/bxfzzti" target="_blank" rel="noopener">github.com/bxfzzti</a></li>
      <li>Bug 反馈、路由适配与隐私咨询：<a href="https://github.com/bxfzzti/WiFidoctor/issues" target="_blank" rel="noopener">github.com/bxfzzti/WiFidoctor/issues</a></li>
      <li>隐私与广告披露：<a href="/privacy">speedtest.dayai.vip/privacy</a> · <a href="https://dayai.vip/privacy/" target="_blank" rel="noopener">dayai.vip/privacy/</a></li>
    </ul>
  </section>
  `,
);
