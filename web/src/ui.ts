export const SPEEDTEST_HTML = `<!doctype html>
<html lang="zh-CN" class="no-js">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>WiFidoctor Speedtest · 国内实时测速与链路定位工作台</title>
  <meta name="description" content="多线国内 CDN 并发上下行实时测速，几秒测清真实带宽、单线程抗丢包与 Bufferbloat 瓶颈，并输出路由器调优与 AI 排障建议。" />
  <meta name="theme-color" content="#000000" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
  <link rel="canonical" href="https://speedtest.dayai.vip/" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="dayai.vip" />
  <meta property="og:title" content="WiFidoctor Speedtest · 国内实时测速与链路定位工作台" />
  <meta property="og:description" content="多线国内 CDN 并发上下行实时测速，几秒测清真实带宽、单线程抗丢包与 Bufferbloat 瓶颈，并输出 6 大品牌路由器调优步骤。" />
  <meta property="og:url" content="https://speedtest.dayai.vip/" />
  <meta property="og:image" content="https://speedtest.dayai.vip/og.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="WiFidoctor Speedtest · 国内实时测速与链路定位" />
  <meta name="twitter:description" content="几秒测清真实带宽与 Bufferbloat 瓶颈，附 30 秒只读体检与 6 大品牌路由调优。" />
  <meta name="twitter:image" content="https://speedtest.dayai.vip/og.jpg" />
  <style>
    :root {
      --bg-dark: #000000;
      --bg-dark-elev: #111216;
      --bg-light: #ffffff;
      --bg-gray: #f5f5f7;
      --ink-light: #f5f5f7;
      --ink-light-muted: #a1a1a6;
      --ink-dark: #1d1d1f;
      --ink-dark-muted: #6e6e73;
      --blue: #2997ff;
      --blue-deep: #0071e3;
      --green: #30d158;
      --amber: #ff9f0a;
      --red: #ff453a;
      --purple: #bf5af2;
      --line-dark: rgba(255, 255, 255, 0.12);
      --line-light: rgba(0, 0, 0, 0.08);
      --radius-lg: 24px;
      --radius-md: 16px;
      --max: 1020px;
    }

    *, *::before, *::after { box-sizing: border-box; }

    html {
      scroll-behavior: smooth;
      background: var(--bg-dark);
      color: var(--ink-light);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "SF Pro SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      font-optical-sizing: auto;
      -webkit-font-smoothing: antialiased;
      text-rendering: optimizeLegibility;
      overflow-x: clip;
    }

    body {
      margin: 0;
      overflow-x: clip;
      line-height: 1.5;
      letter-spacing: 0;
    }
    a { color: inherit; text-decoration: none; }
    button { font-family: inherit; }
    button, a, summary, [role="button"] {
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }
    .nowrap { white-space: nowrap; flex-shrink: 0; }

    .pressable {
      transition: transform 100ms ease-out, background-color 140ms ease, border-color 140ms ease, opacity 140ms ease;
    }
    .pressable:active,
    .pressable.is-pressed {
      transform: scale(0.97);
    }

    .app-viewport {
      min-height: 100vh;
      background: var(--bg-dark);
      transform-origin: center top;
    }

    .wrap { width: min(100% - 40px, var(--max)); margin-inline: auto; }
    .wrap.narrow { width: min(100% - 40px, 760px); }
    .center { text-align: center; }

    /* 1. Sticky Frosted Navigation with Soft Edge Fade */
    .localnav {
      position: sticky;
      top: 0;
      z-index: 100;
      backdrop-filter: saturate(180%) blur(22px);
      -webkit-backdrop-filter: saturate(180%) blur(22px);
      background: rgba(12, 13, 17, 0.78);
    }
    .nav-edge-fade {
      position: absolute;
      left: 0;
      right: 0;
      top: 100%;
      height: 14px;
      pointer-events: none;
      background: linear-gradient(to bottom, rgba(0, 0, 0, 0.55), transparent);
    }

    /* Floating Scroll-Aware Speed Strip (outside #appViewport) */
    .sticky-speed-bar {
      position: fixed;
      top: 62px;
      left: 0;
      right: 0;
      z-index: 95;
      display: flex;
      justify-content: center;
      padding: 0 14px;
      pointer-events: none;
      opacity: 0;
      transform: translate3d(0, -10px, 0) scale(0.96);
      transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .sticky-speed-bar.is-visible {
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
    }
    .sticky-pill {
      pointer-events: auto;
      width: min(100%, 760px);
      padding: 8px 12px 8px 16px;
      border-radius: 999px;
      background: rgba(20, 22, 29, 0.84);
      backdrop-filter: saturate(180%) blur(24px);
      -webkit-backdrop-filter: saturate(180%) blur(24px);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.12);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12px;
    }
    .sticky-bar-text {
      color: #d1d5db;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }
    .sticky-bar-text strong { color: #fff; font-weight: 700; }
    .sticky-bar-cta {
      border: 0;
      border-radius: 999px;
      padding: 5px 12px;
      font-size: 12px;
      font-weight: 700;
      background: var(--blue-deep);
      color: #fff;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .ln-inner {
      width: min(100% - 32px, var(--max));
      height: 54px;
      margin-inline: auto;
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .ln-brand {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      font-weight: 700;
      font-size: 16px;
      letter-spacing: -0.02em;
      margin-right: auto;
    }

    .ln-brand small {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(41, 151, 255, 0.16);
      color: #8cd3ff;
    }

    .ln-links {
      display: flex;
      align-items: center;
      gap: 20px;
      font-size: 13px;
      color: var(--ink-light-muted);
    }

    .ln-links a:hover { color: var(--ink-light); }

    .ln-cta {
      font-size: 12px;
      font-weight: 600;
      padding: 6px 14px;
      border-radius: 999px;
      background: var(--blue-deep);
      color: #fff;
      transition: background .2s, transform .2s;
    }

    .ln-cta:hover { background: var(--blue); transform: translateY(-1px); }

    /* 2. Hero */
    .hero {
      position: relative;
      padding: 46px 0 72px;
      background:
        radial-gradient(680px 360px at 50% 8%, rgba(41, 151, 255, 0.22), transparent 68%),
        radial-gradient(540px 320px at 78% 35%, rgba(48, 209, 88, 0.12), transparent 70%),
        var(--bg-dark);
      overflow: hidden;
    }

    .hero-title {
      margin: 0 auto 12px;
      max-width: 780px;
      font-size: clamp(32px, 5.6vw, 56px);
      line-height: 1.06;
      font-weight: 750;
      letter-spacing: -0.03em;
      text-wrap: balance;
    }

    .hero-title .grad {
      background: linear-gradient(120deg, #ffffff 10%, #8cd3ff 55%, #5ce888 100%);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }

    .hero-sub {
      margin: 0 auto 28px;
      max-width: 620px;
      font-size: clamp(15px, 2vw, 18px);
      color: var(--ink-light-muted);
      line-height: 1.5;
      letter-spacing: 0;
      text-wrap: balance;
    }

    /* Speedometer Stage Card */
    .speed-stage {
      width: min(100%, 820px);
      margin: 0 auto;
      border-radius: var(--radius-lg);
      background: #0d1017;
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 32px 90px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
      overflow: hidden;
      text-align: left;
    }

    .stage-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 13px 18px;
      background: rgba(255, 255, 255, 0.035);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .room-pills {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }

    .room-pills > span {
      font-size: 12px;
      color: var(--ink-light-muted);
      letter-spacing: 0.01em;
      white-space: nowrap;
    }

    .seg-rail {
      position: relative;
      display: inline-flex;
      align-items: center;
      padding: 3px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.11);
      gap: 2px;
      isolation: isolate;
      max-width: 100%;
    }
    .seg-indicator {
      position: absolute;
      left: 0;
      top: 3px;
      border-radius: 999px;
      background: rgba(41, 151, 255, 0.28);
      border: 1px solid rgba(41, 151, 255, 0.65);
      z-index: 0;
      pointer-events: none;
      will-change: transform, width;
    }
    .tabs .seg-indicator {
      background: #fff;
      border-color: transparent;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
    }

    .pill {
      position: relative;
      z-index: 1;
      border: 0;
      background: transparent;
      color: var(--ink-light-muted);
      border-radius: 999px;
      padding: 4px 11px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
      transition: color .15s ease;
    }

    .pill.active {
      color: #fff;
    }

    .exit-pill {
      font-size: 12px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(48, 209, 88, 0.12);
      border: 1px solid rgba(48, 209, 88, 0.3);
      color: #86efac;
    }

    .exit-pill.warn {
      background: rgba(255, 159, 10, 0.14);
      border-color: rgba(255, 159, 10, 0.42);
      color: #fcd34d;
    }

    .stage-main {
      padding: 28px 24px 24px;
      text-align: center;
    }

    .wx-banner {
      display: none;
      margin-bottom: 16px;
      padding: 9px 13px;
      border-radius: 12px;
      background: rgba(255, 159, 10, 0.14);
      border: 1px solid rgba(255, 159, 10, 0.4);
      color: #fde68a;
      font-size: 12.5px;
      text-align: left;
    }

    .gauge-readout {
      font-size: clamp(46px, 9vw, 72px);
      font-weight: 800;
      line-height: 1.05;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
      color: #fff;
    }

    .gauge-unit {
      font-size: 18px;
      font-weight: 600;
      color: var(--ink-light-muted);
      margin-left: 6px;
      letter-spacing: 0;
    }

    .gauge-sub {
      margin-top: 6px;
      font-size: 13px;
      color: var(--ink-light-muted);
      min-height: 20px;
    }

    .start-btn {
      margin-top: 20px;
      width: min(100%, 340px);
      padding: 15px 28px;
      border: none;
      border-radius: 999px;
      background: linear-gradient(135deg, var(--blue-deep), #2563eb);
      color: #fff;
      font-size: 17px;
      font-weight: 700;
      letter-spacing: 0.3px;
      cursor: pointer;
      box-shadow: 0 12px 30px rgba(0, 113, 227, 0.4);
      transition: transform .15s ease, opacity .15s ease;
    }

    .start-btn:hover { transform: translateY(-1px); }
    .start-btn:disabled { opacity: 0.65; cursor: not-allowed; transform: none; }

    .prog-wrap {
      display: none;
      width: min(100%, 420px);
      margin: 16px auto 0;
    }

    .prog-bar {
      height: 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
    }

    .prog-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, var(--blue), var(--green));
      transition: width .16s ease;
    }

    /* Results + Scrubbable Throughput Wave */
    .result-area {
      display: none;
      text-align: left;
      margin-top: 24px;
      padding-top: 22px;
      border-top: 1px solid rgba(255, 255, 255, 0.12);
    }

    .result-area.show { display: block; }

    .wave-box {
      margin-bottom: 14px;
      padding: 12px 14px;
      border-radius: 14px;
      background: #07090e;
      border: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .wave-scrub-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 12px;
      letter-spacing: 0.01em;
      color: var(--ink-light-muted);
    }
    .wave-scrub-bar strong { color: #fff; font-weight: 700; }
    .wave-legend { display: inline-flex; align-items: center; gap: 10px; font-size: 11.5px; }
    .wave-dot {
      display: inline-block;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      margin-right: 4px;
      vertical-align: middle;
    }
    .wave-touch-area {
      position: relative;
      touch-action: none;
      cursor: crosshair;
      user-select: none;
      -webkit-user-select: none;
    }
    #speedWaveSvg { width: 100%; display: block; overflow: visible; }

    .metrics-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }

    .m-card {
      background: #07090e;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 14px;
      padding: 11px 12px;
    }

    .m-card small {
      display: block;
      font-size: 11.5px;
      color: var(--ink-light-muted);
      margin-bottom: 2px;
    }

    .m-card strong {
      font-size: 20px;
      font-weight: 750;
      font-variant-numeric: tabular-nums;
    }

    .m-card em {
      font-style: normal;
      font-size: 11.5px;
      color: var(--ink-light-muted);
      margin-left: 3px;
    }

    .m-sub {
      font-size: 11px;
      color: #94a3b8;
      margin-top: 3px;
      line-height: 1.3;
    }

    /* Layer 1: Verdict */
    .verdict-card {
      padding: 15px 16px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.04);
      border-left: 4px solid var(--blue);
      margin-bottom: 12px;
    }

    .verdict-card.good { border-left-color: var(--green); }
    .verdict-card.warn { border-left-color: var(--amber); }
    .verdict-card.bad { border-left-color: var(--red); }

    .verdict-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 6px;
    }

    .lamp { font-size: 12.5px; font-weight: 700; padding: 3px 10px; border-radius: 999px; }
    .lamp.good { background: rgba(48, 209, 88, 0.16); color: #4ade80; }
    .lamp.warn { background: rgba(255, 159, 10, 0.18); color: #fbbf24; }
    .lamp.bad { background: rgba(255, 69, 58, 0.18); color: #f87171; }
    .score-tag, .grade-tag {
      font-size: 11.5px;
      font-weight: 700;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: #e2e8f0;
    }
    .grade-tag.good { color: #4ade80; border-color: rgba(48, 209, 88, 0.4); }
    .grade-tag.warn { color: #fbbf24; border-color: rgba(255, 159, 10, 0.4); }
    .grade-tag.bad { color: #f87171; border-color: rgba(255, 69, 58, 0.4); }

    .scene-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .sc-pill {
      font-size: 11.5px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: #07090e;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .sc-pill.good { color: #4ade80; border-color: rgba(48, 209, 88, 0.35); }
    .sc-pill.warn { color: #fbbf24; border-color: rgba(255, 159, 10, 0.35); }
    .sc-pill.bad { color: #f87171; border-color: rgba(255, 69, 58, 0.35); }

    .verdict-card h3 { margin: 0 0 4px; font-size: 17px; }
    .verdict-card p { margin: 0; font-size: 13.5px; color: #cbd5e1; }

    /* Layer 2 & 3: Natural Context-Aware Guidance */
    .next-box {
      padding: 16px;
      border-radius: 14px;
      background: linear-gradient(155deg, rgba(0, 113, 227, 0.16), rgba(17, 18, 22, 0.95));
      border: 1px solid rgba(41, 151, 255, 0.42);
    }

    .next-box .bridge-title {
      font-size: 13.5px;
      font-weight: 700;
      color: #8cd3ff;
      margin: 0 0 6px;
    }

    .next-box .bridge-why {
      font-size: 13px;
      color: #cbd5e1;
      margin: 0 0 10px;
    }

    .next-list {
      margin: 0 0 12px;
      padding-left: 18px;
      font-size: 13.5px;
      color: #f1f5f9;
      display: grid;
      gap: 6px;
    }

    .ctx-tags {
      margin: 0 0 14px;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.09);
      display: grid;
      gap: 8px;
    }

    .ctx-hint {
      font-size: 11.5px;
      color: var(--ink-light-muted);
      margin: 0;
    }

    .ctx-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .ctx-label {
      font-size: 12px;
      font-weight: 600;
      color: #93c5fd;
      min-width: 56px;
    }

    .ctx-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .ctx-pill {
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.05);
      color: #cbd5e1;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
      transition: all .15s ease;
    }

    .ctx-pill:hover {
      border-color: rgba(41, 151, 255, 0.55);
      color: #fff;
    }

    .ctx-pill.active {
      background: rgba(41, 151, 255, 0.24);
      border-color: #60a5fa;
      color: #fff;
    }

    .next-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
      align-items: stretch;
    }

    .secondary-actions {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .mode-row {
      margin-top: 12px;
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 12px;
      color: var(--ink-light-muted);
    }

    .mode-rail {
      display: inline-flex;
      gap: 4px;
      padding: 3px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
    }

    .mode-pill {
      padding: 6px 12px;
      border-radius: 999px;
      border: none;
      background: transparent;
      color: var(--ink-light-muted);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: color .15s ease, background .15s ease;
    }

    .mode-pill.active {
      background: rgba(41, 151, 255, 0.24);
      color: #fff;
    }

    .mode-ext-link {
      color: #8cd3ff;
      font-weight: 600;
      padding: 4px 6px;
    }

    .mode-ext-link:hover { text-decoration: underline; }

    .more-disclosure {
      margin-top: 12px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.035);
      border: 1px solid rgba(255, 255, 255, 0.1);
      overflow: hidden;
    }

    .more-disclosure > summary {
      list-style: none;
      cursor: pointer;
      padding: 12px 14px;
      min-height: 44px;
      font-size: 13px;
      font-weight: 600;
      color: #93c5fd;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .more-disclosure > summary::-webkit-details-marker { display: none; }
    .more-disclosure > summary::after { content: "展开 ▾"; font-size: 12px; color: var(--ink-light-muted); }
    .more-disclosure[open] > summary::after { content: "收起 ▴"; }
    .more-disclosure-body { padding: 0 14px 14px; border-top: 1px solid rgba(255, 255, 255, 0.07); padding-top: 12px; }

    .btn-ai {
      flex: 0 0 auto;
      width: 100%;
      min-height: 46px;
      padding: 12px 18px;
      border-radius: 999px;
      border: none;
      background: var(--blue-deep);
      color: #fff;
      font-size: 14.5px;
      font-weight: 700;
      cursor: pointer;
      transition: background .15s ease, transform 100ms ease-out;
    }
    .btn-ai:hover { background: var(--blue); }
    .btn-ai.copied { background: #198754; color: #fff; }

    .btn-sub {
      flex: 0 0 auto;
      min-height: 44px;
      padding: 10px 14px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(255, 255, 255, 0.06);
      color: #fff;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      text-align: center;
      white-space: nowrap;
    }

    .link-skill { display: inline-flex; align-items: center; min-height: 40px; font-size: 13px; font-weight: 600; color: #8cd3ff; }
    .copy-ok { display: none; margin-top: 8px; font-size: 12.5px; color: #4ade80; }
    .copy-fallback {
      margin-top: 10px;
      padding: 10px 12px;
      border-radius: 12px;
      background: #07090e;
      border: 1px solid rgba(41, 151, 255, 0.45);
    }
    .copy-fallback-hint {
      margin: 0 0 8px;
      font-size: 12px;
      color: #93c5fd;
    }
    .copy-fallback-ta {
      width: 100%;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      color: #f8fafc;
      padding: 8px 10px;
      font-family: inherit;
      font-size: 16px;
      line-height: 1.45;
      resize: vertical;
      outline: none;
    }
    .toast {
      position: fixed;
      left: 50%;
      bottom: calc(22px + env(safe-area-inset-bottom, 0px));
      transform: translate3d(-50%, 12px, 0);
      background: #fff;
      color: #111318;
      padding: 10px 18px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 700;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
      opacity: 0;
      pointer-events: none;
      transition: opacity 180ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
      z-index: 1050;
      max-width: calc(100vw - 32px);
      text-align: center;
    }
    .toast.show { opacity: 1; transform: translate3d(-50%, 0, 0); }

    .cmp-line {
      display: none;
      margin-top: 12px;
      padding: 10px 13px;
      border-radius: 12px;
      background: #07090e;
      border: 1px solid rgba(255, 255, 255, 0.1);
      font-size: 12.5px;
      color: #cbd5e1;
    }
    .cmp-line.show { display: block; }
    .cmp-clear {
      margin-left: 8px;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: transparent;
      color: #93c5fd;
      font-size: 11.5px;
      cursor: pointer;
    }

    /* Interruptible Apple Bottom Sheet for Share Card */
    .sheet-backdrop {
      position: fixed;
      inset: 0;
      z-index: 980;
      background: rgba(0, 0, 0, 0.64);
      opacity: 0;
      pointer-events: none;
      will-change: opacity;
    }
    .sheet-backdrop.is-active { pointer-events: auto; }

    .card-modal.apple-sheet {
      position: fixed;
      left: 50%;
      bottom: 0;
      z-index: 999;
      width: min(460px, 100%);
      max-height: 90vh;
      margin-left: calc(min(460px, 100%) / -2);
      border-radius: 28px 28px 0 0;
      background: rgba(18, 21, 30, 0.92);
      backdrop-filter: saturate(180%) blur(28px);
      -webkit-backdrop-filter: saturate(180%) blur(28px);
      border-top: 1px solid rgba(255, 255, 255, 0.18);
      border-left: 1px solid rgba(255, 255, 255, 0.08);
      border-right: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 -16px 48px rgba(0, 0, 0, 0.72);
      color: #f8fafc;
      display: flex;
      flex-direction: column;
      padding-bottom: calc(18px + env(safe-area-inset-bottom, 0px));
      transform: translate3d(0, 110%, 0);
      visibility: hidden;
      will-change: transform, opacity;
    }
    .card-modal.apple-sheet::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      top: 100%;
      height: 220px;
      background: inherit;
      pointer-events: none;
    }
    .card-modal.apple-sheet.is-mounted {
      visibility: visible;
      pointer-events: auto;
    }
    .sheet-handle-area {
      padding: 10px 0 4px;
      display: flex;
      justify-content: center;
      cursor: grab;
      touch-action: none;
    }
    .sheet-handle {
      width: 40px;
      height: 5px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.28);
    }
    .sheet-header {
      padding: 4px 18px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      cursor: grab;
      touch-action: none;
    }
    .sheet-title {
      margin: 0;
      font-size: 15.5px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .sheet-body {
      padding: 14px 18px 8px;
      overflow-y: auto;
      overscroll-behavior: contain;
      text-align: center;
    }
    .sheet-body img {
      width: 100%;
      height: auto;
      border-radius: 14px;
      display: block;
      margin-bottom: 12px;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .card-modal-actions {
      display: flex;
      gap: 10px;
      justify-content: center;
      flex-wrap: wrap;
    }

    .hero-fine {
      margin: 18px auto 0;
      max-width: 720px;
      font-size: 12.5px;
      letter-spacing: 0.01em;
      color: var(--ink-light-muted);
    }

    /* Sections (Apple white / gray / black rhythm) */
    .sec { padding: 80px 0; }
    .sec-black { background: var(--bg-dark); color: var(--ink-light); }
    .sec-white { background: var(--bg-light); color: var(--ink-dark); }
    .sec-gray { background: var(--bg-gray); color: var(--ink-dark); }

    .eyebrow { margin: 0 0 10px; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
    .eyebrow.blue { color: var(--blue-deep); }
    .eyebrow.purple { color: #8944ab; }
    .eyebrow.green { color: #198754; }
    .eyebrow.on-dark { color: var(--blue); }

    .title { margin: 0 0 14px; font-size: clamp(26px, 4vw, 40px); line-height: 1.12; font-weight: 750; letter-spacing: -0.03em; text-wrap: balance; }
    .lead { margin: 0 auto 38px; font-size: clamp(15.5px, 2vw, 18px); color: var(--ink-dark-muted); line-height: 1.5; letter-spacing: 0; text-wrap: balance; }
    .sec-black .lead { color: var(--ink-light-muted); }

    /* Section 2: Method */
    .nv { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; margin-bottom: 34px; }
    .nv-card { border-radius: var(--radius-lg); padding: 28px; border: 1px solid var(--line-light); }
    .nv-other { background: var(--bg-gray); }
    .nv-ours { background: linear-gradient(155deg, #0d1626 0%, #101d19 100%); color: #fff; border-color: rgba(41, 151, 255, 0.35); }
    .nv-head { margin: 0 0 14px; font-size: 14.5px; font-weight: 700; opacity: 0.78; }
    .nv-list { margin: 0; padding-left: 20px; display: grid; gap: 10px; font-size: 15px; }
    .nv-big { margin: 0 0 14px; font-size: clamp(22px, 3vw, 30px); line-height: 1.2; font-weight: 750; color: #8cd3ff; }
    .nv-sub { margin: 0; font-size: 14.5px; color: rgba(255, 255, 255, 0.8); }

    .seg-box { background: var(--bg-gray); border: 1px solid var(--line-light); border-radius: var(--radius-lg); padding: 26px; }
    .seg-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
    .seg-head h3 { margin: 0; font-size: 19px; }
    .seg-nodes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 16px; }
    .seg-btn {
      text-align: left;
      padding: 15px;
      border-radius: var(--radius-md);
      border: 1.5px solid var(--line-light);
      background: #fff;
      color: var(--ink-dark);
      cursor: pointer;
      transition: border-color .18s, box-shadow .18s, transform .18s;
    }
    .seg-btn:hover { transform: translateY(-2px); }
    .seg-btn.active { border-color: var(--blue-deep); box-shadow: 0 8px 24px rgba(0, 113, 227, 0.14); }
    .seg-btn strong { display: block; font-size: 14.5px; margin-bottom: 4px; }
    .seg-btn span { font-size: 12.5px; color: var(--ink-dark-muted); }
    .seg-detail {
      background: #fff;
      border-radius: var(--radius-md);
      padding: 18px 20px;
      border: 1px solid var(--line-light);
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
    .seg-detail small { display: block; font-size: 12px; font-weight: 700; color: var(--ink-dark-muted); margin-bottom: 4px; }
    .seg-detail p { margin: 0; font-size: 14px; font-weight: 550; }

    /* Section 3: Cases */
    .case-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
    .case-card {
      background: #fff;
      border-radius: var(--radius-lg);
      padding: 26px;
      border: 1px solid var(--line-light);
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.04);
    }
    .case-tag {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: #edf5ff;
      color: var(--blue-deep);
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 12px;
    }
    .case-metric { display: flex; align-items: baseline; gap: 10px; margin-bottom: 10px; }
    .case-metric del { font-size: 15px; color: #9b9ba0; }
    .case-metric strong { font-size: 30px; line-height: 1.1; color: #15803d; }
    .case-card h3 { margin: 0 0 8px; font-size: 17.5px; }
    .case-card p { margin: 0; font-size: 14px; color: var(--ink-dark-muted); }

    /* Section 4: AI & Script Handoff */
    .tabs {
      position: relative;
      display: inline-flex;
      gap: 4px;
      padding: 5px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid var(--line-dark);
      margin-bottom: 22px;
      flex-wrap: nowrap;
      justify-content: center;
      max-width: 100%;
      isolation: isolate;
    }
    .tab-btn {
      position: relative;
      z-index: 1;
      border: none;
      background: transparent;
      color: var(--ink-light-muted);
      padding: 8px 15px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
      transition: color .18s ease;
    }
    .tab-btn.active { color: #000; font-weight: 700; }
    .tab-panel {
      display: none;
      background: var(--bg-dark-elev);
      border: 1px solid var(--line-dark);
      border-radius: var(--radius-lg);
      padding: 26px;
      text-align: left;
    }
    .tab-panel.active { display: block; }
    .step-block { margin-bottom: 20px; }
    .step-block:last-child { margin-bottom: 0; }
    .step-label {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 8px;
      font-size: 14px;
      font-weight: 650;
    }
    .code-box {
      background: #07090e;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 14px;
      padding: 14px 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
      line-height: 1.55;
      color: #d6e4ff;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-all;
      margin: 0;
    }
    .copy-btn {
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(255, 255, 255, 0.08);
      color: #fff;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
      transition: background .18s, border-color .18s;
    }
    .copy-btn:hover { background: var(--blue-deep); border-color: var(--blue-deep); }
    .copy-btn.copied { background: #198754; border-color: #198754; }

    .mini-term {
      margin-top: 16px;
      border-radius: 14px;
      background: #07090e;
      border: 1px solid rgba(255, 255, 255, 0.12);
      padding: 14px 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12.5px;
      line-height: 1.6;
      color: #cbd5e1;
    }
    .mini-term-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      gap: 8px;
      flex-wrap: wrap;
    }
    .chip-switch {
      display: inline-flex;
      gap: 2px;
      padding: 3px;
    }
    .chip-btn {
      position: relative;
      z-index: 1;
      border: 0;
      background: transparent;
      color: var(--ink-light-muted);
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
      transition: color .15s ease;
    }
    .chip-btn.active { color: #fff; }
    .tag-ok { color: var(--green); font-weight: 700; }
    .tag-warn { color: var(--amber); font-weight: 700; }
    .tag-red { color: var(--red); font-weight: 700; }
    .tag-dim { color: #8c93a3; }

    /* Section 5: FAQ & Footer */
    .faq-list { display: grid; gap: 14px; }
    .faq-item { background: #fff; border: 1px solid var(--line-light); border-radius: var(--radius-md); padding: 20px 24px; }
    .faq-item summary {
      font-size: 16.5px;
      font-weight: 700;
      cursor: pointer;
      list-style: none;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .faq-item summary::-webkit-details-marker { display: none; }
    .faq-item summary::after { content: "+"; font-size: 20px; font-weight: 400; color: var(--ink-dark-muted); transition: transform .2s ease; }
    .faq-item[open] summary::after { content: "−"; }
    .faq-body-wrap { overflow: hidden; will-change: height, opacity; }
    .faq-body p { margin: 12px 0 0; font-size: 14.5px; color: var(--ink-dark-muted); }

    .footer {
      background: var(--bg-dark);
      color: var(--ink-light-muted);
      border-top: 1px solid var(--line-dark);
      padding: 36px 0 52px;
      font-size: 13px;
      letter-spacing: 0.01em;
    }
    .footer-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; }
    .footer-links { display: flex; flex-wrap: wrap; gap: 18px; }
    .footer-links a:hover { color: var(--ink-light); }

    .js .reveal { opacity: 0; transform: translateY(16px); transition: opacity .5s ease, transform .5s ease; }
    .js .reveal.visible, .no-js .reveal { opacity: 1; transform: none; }

    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      .pressable,
      .pressable:active,
      .pressable.is-pressed { transition: opacity 150ms ease !important; transform: none !important; }
      .js .reveal { opacity: 1 !important; transform: none !important; transition: none !important; }
      .sticky-speed-bar { transform: none !important; transition: opacity 180ms ease !important; }
      .sticky-speed-bar.is-visible { transform: none !important; }
      .app-viewport { transform: none !important; border-radius: 0 !important; }
      .card-modal.apple-sheet { transform: translate3d(0, 0, 0) !important; opacity: 0; transition: opacity 180ms ease !important; }
      .card-modal.apple-sheet.is-reduced-open { opacity: 1 !important; }
      .sheet-backdrop { transition: opacity 180ms ease !important; }
    }

    @media (prefers-reduced-transparency: reduce) {
      .localnav,
      .sticky-pill,
      .card-modal.apple-sheet {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        background: #12141b !important;
      }
      .sheet-backdrop { background: rgba(0, 0, 0, 0.84) !important; }
    }

    @media (prefers-contrast: more) {
      .speed-stage,
      .m-card,
      .wave-box,
      .sticky-pill,
      .card-modal.apple-sheet,
      .seg-box,
      .case-card,
      .faq-item {
        border-color: rgba(255, 255, 255, 0.45) !important;
      }
      .sec-white .seg-box,
      .sec-gray .case-card,
      .sec-gray .faq-item {
        border-color: rgba(0, 0, 0, 0.35) !important;
      }
      .hero-sub,
      .hero-fine,
      .gauge-sub,
      .m-sub {
        color: #e2e8f0 !important;
      }
    }

    @media (max-width: 860px) {
      .nv, .seg-nodes, .seg-detail, .case-grid { grid-template-columns: 1fr; }
      .metrics-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .ln-links { display: none; }
      .sec { padding: 58px 0; }
      .hero { padding: 30px 0 54px; }
      .stage-main { padding: 22px 16px 20px; }
    }

    @media (max-width: 640px) {
      .wrap { width: min(100% - 24px, var(--max)); }
      .wrap.narrow { width: min(100% - 24px, 760px); }
      .ln-inner { width: min(100% - 24px, var(--max)); }
      .ln-cta { min-height: 44px; display: inline-flex; align-items: center; padding: 0 16px; }
      .stage-top { padding: 11px 12px; gap: 8px; }
      .room-pills { width: 100%; justify-content: flex-start; gap: 6px; }
      .pill { min-height: 44px; padding: 8px 11px; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; }
      .ctx-pill { min-height: 44px; padding: 8px 12px; font-size: 12.5px; display: inline-flex; align-items: center; justify-content: center; }
      .mode-pill { min-height: 44px; padding: 8px 12px; }
      .exit-pill { font-size: 11.5px; padding: 5px 10px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .tabs { padding: 4px; gap: 2px; }
      .tab-btn { min-height: 44px; padding: 8px 10px; font-size: 12px; }
      .tab-panel { padding: 18px 14px; }
      .copy-btn { min-height: 44px; padding: 8px 12px; font-size: 12px; white-space: nowrap; display: inline-flex; align-items: center; justify-content: center; }
      .cmp-clear { min-height: 44px; padding: 6px 12px; display: inline-flex; align-items: center; margin-top: 6px; margin-left: 0; }
      .next-actions { flex-direction: column; align-items: stretch; }
      .btn-ai, .btn-sub {
        flex: 0 0 auto;
        width: 100%;
        min-width: 0;
        min-height: 44px;
        padding: 12px 14px;
        text-align: center;
        white-space: nowrap;
      }
      .link-skill { margin-left: 0; text-align: center; padding-top: 4px; }
      .sticky-speed-bar {
        top: auto !important;
        bottom: max(12px, env(safe-area-inset-bottom)) !important;
        transform: translate3d(0, 12px, 0) scale(0.96);
      }
      .sticky-speed-bar.is-visible {
        transform: translate3d(0, 0, 0) scale(1);
      }
      .sticky-pill { padding: 7px 10px 7px 13px; font-size: 11.5px; }
      .footer { padding-bottom: 84px; }
    }
    @media (max-width: 768px) {
      .sticky-speed-bar {
        top: auto !important;
        bottom: max(12px, env(safe-area-inset-bottom)) !important;
      }
      .footer { padding-bottom: 84px; }
    }
  </style>
  <script>
    (function (h) {
      h.classList.replace("no-js", "js");
      setTimeout(function () {
        if (!h.classList.contains("ready")) h.classList.replace("js", "no-js");
      }, 3000);
    })(document.documentElement);
  </script>
</head>
<body>
  <nav class="localnav" aria-label="主导航">
    <div class="ln-inner">
      <a class="ln-brand" href="#top">
        <img src="/icon.svg" alt="" width="24" height="24" />
        <span>WiFidoctor</span>
        <small>Speedtest</small>
      </a>
      <div class="ln-links">
        <a href="#top">测速</a>
        <a href="#method">定界原理</a>
        <a href="#cases">真实案例</a>
        <a href="#ai-guide">用 AI 深查</a>
        <a href="#faq">常见问题</a>
      </div>
      <a class="ln-cta pressable nowrap" href="#top">立即测速</a>
    </div>
    <div class="nav-edge-fade" aria-hidden="true"></div>
  </nav>
  <div id="appViewport" class="app-viewport">

  <main>
    <!-- 1. Hero: 3s Direct In-Page Speed Test + Topology Map + Natural Guidance -->
    <section class="hero" id="top">
      <div class="wrap center">
        <h1 class="hero-title">
          家里的网到底快不快？<br />
          <span class="grad">点一下，几秒测清真实带宽。</span>
        </h1>
        <p class="hero-sub">
          多线国内节点实时测出真实上下行、单线程与 Bufferbloat 排队延迟，自动给出根因定位与路由器调优建议。
        </p>

        <div class="speed-stage" aria-label="实时测速与链路定位工作台">
          <div class="stage-top">
            <div class="room-pills" id="roomPills">
              <span>位置</span>
              <div id="roomPillTrack" class="seg-rail">
                <button class="pill pressable active" type="button" data-room="当前位置">当前位置</button>
                <button class="pill pressable" type="button" data-room="客厅">客厅</button>
                <button class="pill pressable" type="button" data-room="卧室">卧室</button>
                <button class="pill pressable" type="button" data-room="书房">书房</button>
              </div>
            </div>
            <div id="exitPill" class="exit-pill">正在检查网络出口...</div>
          </div>

          <div class="stage-main">
            <div id="wxBanner" class="wx-banner">
              检测到正在使用微信内置浏览器：若测速偏慢或中断，建议点右上角「… → 在浏览器 / Safari 中打开」。
            </div>

            <div class="gauge-readout"><span id="gaugeNum">0.0</span><span class="gauge-unit">Mbps</span></div>
            <div id="gaugeSub" class="gauge-sub">手机、电脑点开即测，同步测国内单/多线下载、上传与负载延迟</div>

            <button id="btnStart" class="start-btn pressable" type="button">开始测速</button>

            <div class="mode-row">
              <div class="mode-rail" id="modePills" role="group" aria-label="测速精度模式">
                <button class="mode-pill pressable active" type="button" data-mode="fast">快速 (~6秒)</button>
                <button class="mode-pill pressable" type="button" data-mode="precise">精准 (~12秒)</button>
              </div>
              <a class="mode-ext-link" href="https://test.ustc.edu.cn" target="_blank" rel="noopener">中科大对照 ↗</a>
            </div>

            <div id="progWrap" class="prog-wrap">
              <div class="prog-bar"><div id="progFill" class="prog-fill"></div></div>
            </div>

            <div id="speedWaveBox" class="wave-box" hidden style="margin-top:16px;text-align:left;">
              <div id="waveScrubBar" class="wave-scrub-bar">
                <span id="waveScrubText">实时速率曲线（单流 → 多线 → 上行独立标尺）</span>
                <span class="wave-legend">
                  <span><i class="wave-dot" style="background:#38bdf8;"></i>单流</span>
                  <span><i class="wave-dot" style="background:#2997ff;"></i>多线</span>
                  <span><i class="wave-dot" style="background:#30d158;"></i>上传</span>
                </span>
              </div>
              <div id="speedWaveTouch" class="wave-touch-area">
                <svg id="speedWaveSvg" viewBox="0 0 460 108" role="img" aria-label="分阶段实时速率曲线（单流、多线下载与上行独立标尺）"></svg>
              </div>
            </div>

            <div id="resultArea" class="result-area" aria-live="polite">
              <div class="metrics-strip">
                <div class="m-card"><small>国内下载</small><strong id="mDown">--</strong><em>Mbps</em><div id="mSingleSub" class="m-sub"></div></div>
                <div class="m-card"><small>国内上传</small><strong id="mUp">--</strong><em>Mbps</em></div>
                <div class="m-card"><small>延迟 / 抖动</small><strong id="mPing">--</strong><em>ms</em></div>
                <div class="m-card"><small>负载延迟增幅</small><strong id="mLoad">--</strong><em>ms</em><div id="mLoadSub" class="m-sub"></div></div>
              </div>

              <!-- Layer 1: Compact Verdict + Primary CTA (Progressive Disclosure) -->
              <div id="verdictCard" class="verdict-card">
                <div class="verdict-top">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span id="lampTag" class="lamp good">🟢 流畅</span>
                    <span id="scoreTag" class="score-tag"></span>
                    <span id="gradeTag" class="grade-tag"></span>
                  </div>
                  <div id="sceneRow" class="scene-row"></div>
                </div>
                <h3 id="verdictHead">--</h3>
                <p id="verdictDesc">--</p>
              </div>

              <div class="next-box">
                <div class="next-actions">
                  <button id="btnCopyAI" class="btn-ai pressable" type="button">复制测速结果发给 AI 深查</button>
                  <div class="secondary-actions">
                    <button id="btnSaveCard" class="btn-sub pressable" type="button">保存成绩单 / 对比图</button>
                    <button id="btnAnotherRoom" class="btn-sub pressable" type="button">换个房间再测对比</button>
                  </div>
                </div>
                <div id="copyOk" class="copy-ok">已复制测速结果与专属诊断指令！直接发给豆包 / DeepSeek / ChatGPT 或你的 AI Agent 即可。</div>
                <div id="copyFallback" class="copy-fallback" hidden>
                  <p class="copy-fallback-hint">当前浏览器限制自动写入剪贴板，请长按或全选下方内容复制发给 AI：</p>
                  <textarea id="copyFallbackText" class="copy-fallback-ta" readonly rows="5"></textarea>
                </div>
                <div id="cmpLine" class="cmp-line"></div>

                <!-- Layer 2: Progressive Disclosure for Plan/Pain Tags & Detailed Steps -->
                <details id="moreDetails" class="more-disclosure">
                  <summary>补充宽带套餐 / 痛点与详细排障步骤</summary>
                  <div class="more-disclosure-body">
                    <div class="ctx-tags">
                      <p class="ctx-hint">可选补充（点选后自动按宽带套餐重算达标率与 AI 报告）</p>
                      <div class="ctx-row">
                        <span class="ctx-label">宽带套餐</span>
                        <div class="ctx-pills" id="planPills">
                          <button class="ctx-pill pressable" type="button" data-plan="100M">100M</button>
                          <button class="ctx-pill pressable" type="button" data-plan="200M">200M</button>
                          <button class="ctx-pill pressable" type="button" data-plan="300M">300M</button>
                          <button class="ctx-pill pressable" type="button" data-plan="500M">500M</button>
                          <button class="ctx-pill pressable" type="button" data-plan="1000M">1000M</button>
                          <button class="ctx-pill pressable active" type="button" data-plan="不确定">不确定</button>
                        </div>
                      </div>
                      <div class="ctx-row">
                        <span class="ctx-label">当前痛点</span>
                        <div class="ctx-pills" id="painPills">
                          <button class="ctx-pill pressable active" type="button" data-pain="例行体检">例行体检</button>
                          <button class="ctx-pill pressable" type="button" data-pain="速度跑不满">速度跑不满</button>
                          <button class="ctx-pill pressable" type="button" data-pain="游戏跳 Ping">游戏跳 Ping</button>
                          <button class="ctx-pill pressable" type="button" data-pain="视频卡顿">视频卡顿</button>
                          <button class="ctx-pill pressable" type="button" data-pain="偶发断流">偶发断流</button>
                        </div>
                      </div>
                    </div>
                    <p id="bridgeTitle" class="bridge-title">--</p>
                    <p id="bridgeWhy" class="bridge-why">--</p>
                    <ol id="nextList" class="next-list"></ol>
                    <a class="link-skill" href="#ai-guide">安装 WiFidoctor Skill 或运行本机只读脚本 →</a>
                  </div>
                </details>
              </div>
            </div>
          </div>
        </div>

        <p class="hero-fine">
          多线国内节点并发实测（含 TCP 协议开销补偿），绕开海外中转误差；全流程本地浏览器完成，不采集任何隐私密码。
        </p>
      </div>
    </section>

    <!-- 2. Method & 3-Segment Explorer -->
    <section class="sec sec-white" id="method">
      <div class="wrap">
        <div class="narrow center" style="margin-inline:auto;">
          <p class="eyebrow blue reveal">定界原理</p>
          <h2 class="title reveal">测速告诉你「慢不慢」，WiFidoctor 帮你查清「卡在哪一段」。</h2>
          <p class="lead reveal">测完发现掉速或高抖动后，别急着重启光猫或买新路由器。先把问题拆成三段隔离，大部分故障只需 ¥0–¥15 就能解决。</p>
        </div>

        <div class="nv">
          <div class="nv-card nv-other reveal">
            <p class="nv-head">以前大家卡顿时的常见误区</p>
            <ol class="nv-list">
              <li>测速只有 94M → 以为路由器坏了，下单买更贵的</li>
              <li>书房打游戏延迟高 → 盲目把频宽拉到 160MHz，晚上更卡</li>
              <li>苹果设备死死粘在客厅节点 → 换了几个穿墙模式也没用</li>
              <li>NAS 内网拷贝慢如蜗牛 → 没发现是代理把内网流量送去绕路</li>
              <li>瞎改主路由 PPPoE 拨号 → 光猫没改桥接，全家直接断网</li>
            </ol>
          </div>
          <div class="nv-card nv-ours reveal">
            <p class="nv-head">WiFidoctor 的循证排障路径</p>
            <p class="nv-big">先测出数据，再三段隔离抓真凶。</p>
            <p class="nv-sub">首屏快速确认上下行和负载排队（Bufferbloat）；把结果交给 WiFidoctor Skill 或只读脚本后，自动核对物理层是否掉到 <code>100baseTX</code>、对比三段延迟抖动，并严格遵守防断网安全铁律，给出按花费排序的 Top 3 整改单。</p>
          </div>
        </div>

        <div class="seg-box reveal">
          <div class="seg-head">
            <h3>点一下，看懂三段隔离怎么定位真凶</h3>
            <span style="font-size:13px; color:var(--ink-dark-muted);">点击任意一段切换解读</span>
          </div>
          <div class="seg-nodes">
            <button class="seg-btn pressable active" type="button" data-seg="s1">
              <strong>分段 1：设备 → 身边子路由 / NAS</strong>
              <span>排查百兆网线与 2.4G 粘连</span>
            </button>
            <button class="seg-btn pressable" type="button" data-seg="s2">
              <strong>分段 2：子路由 → 主路由网关</strong>
              <span>单独剥离 Mesh 无线回程质量</span>
            </button>
            <button class="seg-btn pressable" type="button" data-seg="s3">
              <strong>分段 3：主路由 → 公网出口</strong>
              <span>区分上行打满、代理劫持与运营商</span>
            </button>
          </div>
          <div class="seg-detail">
            <div>
              <small>正常达标阈值</small>
              <p id="seg-threshold">有线 &lt; 1 ms（抖动 &lt; 0.3 ms）；近处 5G Wi-Fi 1–3 ms</p>
            </div>
            <div>
              <small>如果这一段飙高，真凶通常是</small>
              <p id="seg-culprit">设备连到了 2.4G、苹果设备隔墙粘连在远处路由器，或用了 4 芯百兆扁平网线。</p>
            </div>
            <div>
              <small>对应最低成本解法</small>
              <p id="seg-fix">台式机/NAS 用 ¥15 六类 8 芯圆线直连身边节点；拆掉双频 Mesh 粘连改独立 SSID。</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. Real Case Studies -->
    <section class="sec sec-gray" id="cases">
      <div class="wrap">
        <div class="narrow center" style="margin-inline:auto;">
          <p class="eyebrow green reveal">真实实测效果</p>
          <h2 class="title reveal">先查证据再花钱：家庭千兆优化前后对比</h2>
          <p class="lead reveal">以下数据均来自真实复测与单变量对比记录，未购买任何高价三频 Mesh 路由器。</p>
        </div>

        <div class="case-grid">
          <div class="case-card reveal">
            <span class="case-tag">花费 ¥15 · 物理层</span>
            <div class="case-metric">
              <del>94 Mbps</del>
              <strong>520+ Mbps</strong>
            </div>
            <h3>抓出 4 芯“伪千兆”扁平线</h3>
            <p>千兆口下测速死锁 94 Mbps，一眼检出 <code>100baseTX</code> 协商状态，换成 8 芯六类圆线后立刻解锁全速。</p>
          </div>
          <div class="case-card reveal">
            <span class="case-tag">花费 ¥0 · 跨房无线回程</span>
            <div class="case-metric">
              <del>118 ms</del>
              <strong>3.40 ms</strong>
            </div>
            <h3>即使传照片备份也不卡</h3>
            <p>定位跨房无线回程与设备粘连，拆掉双频 Mesh 改独立名无线中继并固定干净信道，抖动降至 0.99 ms。</p>
          </div>
          <div class="case-card reveal">
            <span class="case-tag">花费 ¥0 · 代理与存储调优</span>
            <div class="case-metric">
              <del>18 MB/s</del>
              <strong>38+ MB/s</strong>
            </div>
            <h3>解除代理误劫持与无线桥拥堵</h3>
            <p>在代理规则中对局域网段与网盘进程放行 <code>DIRECT</code>，并用本地 SSD 中转顺序同步，内网传输翻倍。</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. Next Step: Hand Off to AI / Skill / 30s Scripts (with automatic verdicts) -->
    <section class="sec sec-black" id="ai-guide">
      <div class="wrap center">
        <p class="eyebrow on-dark reveal">深度排查与自动诊断脚本</p>
        <h2 class="title reveal">把 WiFidoctor Skill 发给 AI，30 秒定位根因。</h2>
        <p class="lead reveal">浏览器看不到你家网线协商和路由器内网延迟。装上 Skill 让 AI 接管，或直接运行下方本地脚本（已内置自动体检结论与下一步建议）。</p>

        <div id="aiTabs" class="tabs" role="tablist" aria-label="深度排查方式">
          <button class="tab-btn pressable active" type="button" data-tab="tab-skill">发给 AI / 安装 Skill</button>
          <button class="tab-btn pressable" type="button" data-tab="tab-mac">Mac 30 秒体检</button>
          <button class="tab-btn pressable" type="button" data-tab="tab-win">Win 30 秒体检</button>
        </div>

        <div class="tab-panel active" id="tab-skill">
          <div class="step-block">
            <div class="step-label">
              <span>第 1 步（推荐 · 零远程管道安装）：直接从 GitHub 克隆源码并复制到本地 Skill 目录</span>
              <button class="copy-btn" type="button" data-copy-target="cmd-skill-git">复制克隆命令</button>
            </div>
            <pre class="code-box" id="cmd-skill-git">git clone https://github.com/bxfzzti/WiFidoctor.git &amp;&amp; mkdir -p ~/.gemini/config/skills &amp;&amp; cp -R WiFidoctor/skills/home-network-troubleshooter ~/.gemini/config/skills/</pre>
            <div class="step-label" style="margin-top:12px;">
              <span>备用 1（Mac / Linux）：从 GitHub Raw 下载安装脚本（可先审阅源码再运行）</span>
              <button class="copy-btn" type="button" data-copy-target="cmd-skill">复制安装命令</button>
            </div>
            <pre class="code-box" id="cmd-skill">curl -fsSL https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/scripts/install.sh -o /tmp/wifidoctor_install.sh &amp;&amp; bash /tmp/wifidoctor_install.sh</pre>
            <div class="step-label" style="margin-top:12px;">
              <span>备用 2（Windows PowerShell）：从 GitHub Raw 下载安装脚本</span>
              <button class="copy-btn" type="button" data-copy-target="cmd-skill-win">复制 Win 命令</button>
            </div>
            <pre class="code-box" id="cmd-skill-win">irm https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/scripts/install.ps1 -OutFile $env:TEMP\\wifidoctor_install.ps1; &amp; $env:TEMP\\wifidoctor_install.ps1</pre>
            <p style="margin:8px 0 0; font-size:13px; color:var(--ink-light-muted);">支持 Antigravity / Claude Code / Codex；所有安装器与测速站源码均在 GitHub 公开，执行前可先打开脚本审阅。</p>
          </div>
          <div class="step-block">
            <div class="step-label">
              <span>第 2 步：新开一个 AI 对话，发这句触发词并附上路由器型号与测速结果（支持定界 + 路由参数优化）</span>
              <button class="copy-btn" type="button" data-copy-target="cmd-trigger">复制触发话术</button>
            </div>
            <pre class="code-box" id="cmd-trigger">帮我优化一下网速并调优路由器参数，我的路由器型号是【如小米 AX6000】，顺便看下测速结果：</pre>
          </div>
          <div class="step-block">
            <div class="step-label">
              <span>备用：如果你用豆包 / DeepSeek / ChatGPT / Kimi 等网页版 AI，直接贴这段提示词</span>
              <button class="copy-btn" type="button" data-copy-target="prompt-ai">复制诊断提示词</button>
            </div>
            <pre class="code-box" id="prompt-ai">请扮演遵循「证据优先、先定界再调优」原则的家庭网络工程师，根据我在 speedtest.dayai.vip（或其他测速站）的结果及终端体检输出帮我排查并优化路由器：
1. 若你具备本机终端/只读命令执行能力且测速设备为本机，可先自动做一次纯只读、不改配置、不断网的本机快检（核查网卡协商 100baseTX/1000baseT、Wi-Fi 频段速率与 DFS 信道、系统代理与 TUN、网关分段 Ping），再结合我的宽带套餐基准定界。
2. 区分「手机/Wi-Fi 频段粘连」「Mesh 回程」「100M 网线/光猫口」与「上行拥塞/代理劫持」；未核实光猫桥接和宽带账号密码前，绝不建议将主路由从 DHCP 改为 PPPoE，绝不索要路由器密码，也不让我远程重置正在依赖上网的子路由。
3. 针对我的路由器品牌（小米/华硕/TP-Link/华为/中兴/OpenWrt）给出精确菜单路径与单变量调优动作（如 80MHz、国内优先固定高功率信道 149 或次选 36、拆双频合一、QoS/SQM 限速或代理绕过），每次只改 1 项并给出同位置复测验收标准。</pre>
          </div>
        </div>

        <div class="tab-panel" id="tab-mac">
          <div class="step-block">
            <div class="step-label">
              <span>打开 Mac「终端」下载并执行 GitHub 只读脚本（自动输出三段红绿灯结论，可先 cat 审阅）</span>
              <button class="copy-btn" type="button" data-copy-target="cmd-mac">复制命令</button>
            </div>
            <pre class="code-box" id="cmd-mac">curl -fsSL https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/skills/home-network-troubleshooter/scripts/diagnose_mac.sh -o /tmp/diagnose_mac.sh &amp;&amp; bash /tmp/diagnose_mac.sh</pre>
            <p style="margin:8px 0 0; font-size:13px; color:var(--ink-light-muted);">提示：建议先下载审阅脚本源码；所有脚本均托管在 GitHub 公开仓库。加 <code style="color:#fff;">--quick</code> 可 5 秒跳过测速。</p>
          </div>
          <div class="mini-term">
            <div class="mini-term-bar">
              <span style="color:var(--ink-light-muted);">终端输出示例（含末尾自动结论）</span>
              <div id="simSwitch" class="seg-rail chip-switch">
                <button class="chip-btn pressable active" id="simBefore" type="button">异常定位</button>
                <button class="chip-btn pressable" id="simAfter" type="button">优化验收</button>
              </div>
            </div>
            <div id="simLines"></div>
          </div>
        </div>

        <div class="tab-panel" id="tab-win">
          <div class="step-block">
            <div class="step-label">
              <span>打开 Windows PowerShell 下载并执行 GitHub 只读脚本（支持先用记事本审阅源码）</span>
              <button class="copy-btn" type="button" data-copy-target="cmd-win">复制命令</button>
            </div>
            <pre class="code-box" id="cmd-win">irm https://raw.githubusercontent.com/bxfzzti/WiFidoctor/main/skills/home-network-troubleshooter/scripts/diagnose_win.ps1 -OutFile $env:TEMP\\diagnose_win.ps1; powershell -ExecutionPolicy Bypass -File $env:TEMP\\diagnose_win.ps1</pre>
            <p style="margin:8px 0 0; font-size:13px; color:var(--ink-light-muted);">支持 Windows 10 / 11，跑完会在末尾直接打印「自动体检结论与下一步建议」，也可贴给任意 AI 继续路由器调优。</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. FAQ & Footer -->
    <section class="sec sec-gray" id="faq">
      <div class="wrap narrow">
        <div class="center">
          <p class="eyebrow purple reveal">原理与隐私</p>
          <h2 class="title reveal">测速准吗？为什么有时还要装 Skill 跑本地体检？</h2>
          <p class="lead reveal">多线并发实测，透明标出浏览器权限边界。</p>
        </div>

        <div class="faq-list">
          <details class="faq-item reveal" open>
            <summary>为什么当前页测速能跑满国内宽带上下行？</summary>
            <div class="faq-body-wrap"><div class="faq-body"><p>页面采用多域名并发流式拉取 + 真实 POST 上行压测架构，直接调度国内多线大厂高速边缘节点，并加入标准 TCP/TLS 协议开销补偿（1.06），避免单节点限速和境外路由绕远，能够在几秒内同时测出真实下载、上传与负载延迟。</p></div></div>
          </details>
          <details class="faq-item reveal">
            <summary>为什么有时测完速还需要装 Skill 或跑 30 秒本地体检？</summary>
            <div class="faq-body-wrap"><div class="faq-body"><p>受现代浏览器的安全沙箱限制，任何网页都无权扫描你的局域网设备、读取网卡协商速率（如 100baseTX）或后台路由表。如果网页测速已经发现掉速或卡在 94M，通过 WiFidoctor Skill 或只读终端脚本就能立刻补齐内网那块拼图。</p></div></div>
          </details>
          <details class="faq-item reveal">
            <summary>本站是谁运营的？/api/meta 和测速数据会保留或经过服务端吗？</summary>
            <div class="faq-body-wrap"><div class="faq-body"><p>本站是开源项目 <a href="https://github.com/bxfzzti/WiFidoctor" target="_blank" rel="noopener" style="color:var(--blue);text-decoration:underline;">bxfzzti/WiFidoctor</a> 的同作者配套测速工作台（MIT License），完整 Worker 与前端源码公开于 <a href="https://github.com/bxfzzti/WiFidoctor/tree/main/web" target="_blank" rel="noopener" style="color:var(--blue);text-decoration:underline;">GitHub <code>web/</code> 目录</a>。服务端为无状态 Cloudflare Worker，无数据库、无 KV/D1/R2 存储、无 Cookie 和第三方统计；<code>/api/meta</code> 仅利用 Cloudflare 边缘信息实时返回脱敏后的 IP（末段掩码为 <code>.xxx</code>）与运营商归属以便判断代理分流，不做任何保存；实际下载/上传测速由你的浏览器直连国内/公共 CDN 节点，流量不经过本站。此外 WiFidoctor Skill 也完全兼容中科大 <code>test.ustc.edu.cn</code>、<code>speedtest.net</code> 或纯本机脚本，可随时替代。</p></div></div>
          </details>
          <details class="faq-item reveal">
            <summary>把报告发给 AI 或运行脚本安全吗？会泄露宽带密码和真实 IP 吗？</summary>
            <div class="faq-body-wrap"><div class="faq-body"><p>安全。页面与脚本都不会读取任何账号、Wi-Fi 密码或代理订阅链接；电脑端脚本全部使用系统只读查询命令，且已将公网 IPv6 后缀自动脱敏为 <code>xxxx:xxxx:xxxx:xxxx</code>，详细信息可查阅仓库中的 <a href="https://github.com/bxfzzti/WiFidoctor/blob/main/SECURITY.md" target="_blank" rel="noopener" style="color:var(--blue);text-decoration:underline;">SECURITY.md</a>。</p></div></div>
          </details>
        </div>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="wrap footer-inner">
      <div>
        <strong>WiFidoctor · Speedtest &amp; Troubleshooter</strong> · 开源家庭网络体检与路由调优工具（MIT License）
      </div>
      <div class="footer-links">
        <a href="https://dayai.vip/" target="_blank" rel="noopener">dayai.vip 全部工具</a>
        <a href="https://home.dayai.vip/" target="_blank" rel="noopener">房贷现金流</a>
        <a href="https://resume.dayai.vip/" target="_blank" rel="noopener">一页纸简历</a>
        <a href="https://desk.dayai.vip/" target="_blank" rel="noopener">LanDesk</a>
        <a href="https://gps.dayai.vip/" target="_blank" rel="noopener">iOS GPS</a>
        <a href="https://draw.dayai.vip/" target="_blank" rel="noopener">团队抽签</a>
        <a href="/about">关于与联系</a>
        <a href="/privacy">隐私政策</a>
        <a href="https://github.com/bxfzzti/WiFidoctor" target="_blank" rel="noopener">GitHub 仓库</a>
        <a href="https://github.com/bxfzzti/WiFidoctor/tree/main/web" target="_blank" rel="noopener">测速站源码 (web/)</a>
        <a href="https://github.com/bxfzzti/WiFidoctor/blob/main/SECURITY.md" target="_blank" rel="noopener">安全白皮书</a>
      </div>
    </div>
  </footer>
  </div>

  <!-- Floating Scroll-Aware Speed Strip (outside #appViewport so position:fixed never gets trapped) -->
  <div id="stickySpeedBar" class="sticky-speed-bar" aria-live="polite" aria-hidden="true">
    <div class="sticky-pill">
      <span id="stickyBarText" class="sticky-bar-text">国内多线实测 · 几秒定位带宽与 Bufferbloat 瓶颈</span>
      <a class="sticky-bar-cta pressable" href="#top">测速 ↑</a>
    </div>
  </div>

  <div id="sheetBackdrop" class="sheet-backdrop" aria-hidden="true"></div>
  <section id="cardModal" class="card-modal apple-sheet" role="dialog" aria-modal="true" aria-label="WiFidoctor 成绩单导出" aria-hidden="true">
    <div class="sheet-handle-area" data-sheet-drag>
      <div class="sheet-handle"></div>
    </div>
    <div class="sheet-header" data-sheet-drag>
      <h3 class="sheet-title">WiFidoctor 成绩单导出</h3>
      <button id="btnCloseCard" class="copy-btn pressable" type="button">关闭</button>
    </div>
    <div class="sheet-body">
      <img id="cardPreviewImg" alt="WiFidoctor 网络体检成绩单" />
      <p style="margin:0 0 12px; font-size:12px; color:#94a3b8;">手机可长按图片直接保存，适合发小红书、家庭群或给宽带装维作对照凭证。</p>
      <div class="card-modal-actions">
        <button id="btnShareCard" class="btn-ai pressable" type="button" hidden>系统分享 / 存到相册</button>
        <a id="cardDownloadLink" class="btn-sub pressable" style="text-decoration:none; text-align:center;" download="WiFidoctor-成绩单.png">下载高清 PNG</a>
      </div>
    </div>
  </section>
  <div id="toast" class="toast" role="status" aria-live="polite"></div>
  <script>
  (function () {
    const docEl = document.documentElement;
    const isMobile = /Android|iPhone|iPad|iPod|HarmonyOS|Mobile/i.test(navigator.userAgent);

    // 0. WWDC Fluid Interfaces Physics Primitives (zero external dependencies)
    function prefersReducedMotion() {
      return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function project(initialVelocity, decelerationRate) {
      const d = decelerationRate === undefined ? 0.992 : decelerationRate;
      return ((initialVelocity / 1000) * d) / (1 - d);
    }
    function rubberband(overshoot, dimension, constant) {
      const dim = Math.max(1, dimension);
      const c = constant === undefined ? 0.55 : constant;
      return (overshoot * dim * c) / (dim + c * Math.abs(overshoot));
    }
    function VelocityTracker(windowMs) {
      this.windowMs = windowMs || 90;
      this.samples = [];
    }
    VelocityTracker.prototype.reset = function (value, time) {
      this.samples = [{ value: value, time: time || performance.now() }];
    };
    VelocityTracker.prototype.add = function (value, time) {
      const t = time || performance.now();
      this.samples.push({ value: value, time: t });
      const cutoff = t - this.windowMs;
      while (this.samples.length > 2 && this.samples[0].time < cutoff) this.samples.shift();
    };
    VelocityTracker.prototype.getVelocity = function (now) {
      const t = now || performance.now();
      if (this.samples.length < 2) return 0;
      const last = this.samples[this.samples.length - 1];
      if (t - last.time > 70) return 0;
      const first = this.samples[0];
      const dt = (last.time - first.time) / 1000;
      if (dt <= 0.001) return 0;
      return (last.value - first.value) / dt;
    };

    function AppleSpring(opts) {
      const o = opts || {};
      this.value = o.value || 0;
      this.target = this.value;
      this.velocity = 0;
      this.damping = o.damping !== undefined ? o.damping : 1.0;
      this.response = o.response !== undefined ? o.response : 0.34;
      this.precision = o.precision !== undefined ? o.precision : 0.25;
      this.velocityPrecision = o.velocityPrecision !== undefined ? o.velocityPrecision : 1.5;
      this.onUpdate = o.onUpdate || null;
      this.onComplete = o.onComplete || null;
      this._raf = 0;
      this._lastTime = 0;
      this.running = false;
    }
    AppleSpring.prototype._stepPhysics = function (dt) {
      const response = Math.max(0.05, this.response);
      const w0 = (2 * Math.PI) / response;
      const k = w0 * w0;
      const c = 2 * this.damping * w0;
      const maxStep = 1 / 240;
      let remaining = Math.min(dt, 0.05);
      while (remaining > 0) {
        const h = Math.min(remaining, maxStep);
        const disp = this.value - this.target;
        const acc = -k * disp - c * this.velocity;
        this.velocity += acc * h;
        this.value += this.velocity * h;
        remaining -= h;
      }
    };
    AppleSpring.prototype.setTarget = function (target, opts) {
      const o = opts || {};
      if (o.damping !== undefined) this.damping = o.damping;
      if (o.response !== undefined) this.response = o.response;
      if (o.velocity !== undefined) this.velocity = o.velocity;
      if (o.onUpdate !== undefined) this.onUpdate = o.onUpdate;
      if (o.onComplete !== undefined) this.onComplete = o.onComplete;
      this.target = target;
      if (o.immediate) {
        this.jump(target);
        if (this.onUpdate) this.onUpdate(this.value, 0);
        if (this.onComplete) this.onComplete(this.value);
        return;
      }
      if (!this.running) {
        this.running = true;
        this._lastTime = performance.now();
        const self = this;
        function tick(now) {
          if (!self.running) return;
          const dt = Math.max(0.001, (now - self._lastTime) / 1000);
          self._lastTime = now;
          self._stepPhysics(dt);
          const settled = Math.abs(self.target - self.value) <= self.precision && Math.abs(self.velocity) <= self.velocityPrecision;
          if (settled) {
            self.value = self.target;
            self.velocity = 0;
            self.running = false;
            self._raf = 0;
            if (self.onUpdate) self.onUpdate(self.value, 0);
            if (self.onComplete) self.onComplete(self.value);
            return;
          }
          if (self.onUpdate) self.onUpdate(self.value, self.velocity);
          self._raf = requestAnimationFrame(tick);
        }
        this._raf = requestAnimationFrame(tick);
      }
    };
    AppleSpring.prototype.jump = function (value) {
      this.stop();
      this.value = value;
      this.target = value;
      this.velocity = 0;
    };
    AppleSpring.prototype.stop = function () {
      this.running = false;
      if (this._raf) {
        cancelAnimationFrame(this._raf);
        this._raf = 0;
      }
    };

    function attachSegmentedIndicator(container, activeSelector) {
      if (!container) return { sync: function () {} };
      let pill = container.querySelector(":scope > .seg-indicator");
      if (!pill) {
        pill = document.createElement("span");
        pill.className = "seg-indicator";
        pill.setAttribute("aria-hidden", "true");
        container.prepend(pill);
      }
      let initialized = false;
      const xSpring = new AppleSpring({
        damping: 1.0,
        response: 0.3,
        precision: 0.2,
        velocityPrecision: 1,
        onUpdate: function (x) { pill.style.transform = "translate3d(" + x.toFixed(2) + "px, 0, 0)"; }
      });
      const wSpring = new AppleSpring({
        damping: 1.0,
        response: 0.3,
        precision: 0.2,
        velocityPrecision: 1,
        onUpdate: function (w) { pill.style.width = Math.max(0, w).toFixed(2) + "px"; }
      });
      function sync(immediate) {
        const active = container.querySelector(activeSelector || ".active");
        if (!active) { pill.style.opacity = "0"; return; }
        const cRect = container.getBoundingClientRect();
        const aRect = active.getBoundingClientRect();
        if (cRect.width === 0 || aRect.width === 0) return;
        const targetX = aRect.left - cRect.left;
        const targetW = aRect.width;
        pill.style.height = aRect.height.toFixed(2) + "px";
        pill.style.top = (aRect.top - cRect.top).toFixed(2) + "px";
        pill.style.opacity = "1";
        const snapNow = Boolean(immediate) || !initialized || prefersReducedMotion();
        initialized = true;
        xSpring.setTarget(targetX, { immediate: snapNow });
        wSpring.setTarget(targetW, { immediate: snapNow });
      }
      if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(function () { sync(true); });
        ro.observe(container);
      }
      window.addEventListener("resize", function () { sync(true); }, { passive: true });
      requestAnimationFrame(function () { sync(true); });
      return { sync: sync };
    }

    // Delegated instant press-down tactile feedback
    let pressedEl = null;
    function clearPressed() {
      if (pressedEl) { pressedEl.classList.remove("is-pressed"); pressedEl = null; }
    }
    document.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const target = e.target && e.target.closest ? e.target.closest(".pressable") : null;
      if (!target || target.disabled) return;
      if (pressedEl && pressedEl !== target) pressedEl.classList.remove("is-pressed");
      pressedEl = target;
      target.classList.add("is-pressed");
    });
    document.addEventListener("pointerup", clearPressed, { passive: true });
    document.addEventListener("pointercancel", clearPressed, { passive: true });
    window.addEventListener("blur", clearPressed, { passive: true });

    if (/MicroMessenger/i.test(navigator.userAgent)) {
      document.getElementById("wxBanner").style.display = "block";
    }

    // 1. Scroll reveal + Floating Sticky Speed Bar
    const reveals = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add("visible");
              io.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.12 }
      );
      reveals.forEach((el) => io.observe(el));

      const stickyBar = document.getElementById("stickySpeedBar");
      const startBtnAnchor = document.getElementById("btnStart");
      if (stickyBar && startBtnAnchor) {
        const stickyIo = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            const visibleInView = entry.isIntersecting || entry.boundingClientRect.top > 54;
            stickyBar.classList.toggle("is-visible", !visibleInView);
            stickyBar.setAttribute("aria-hidden", String(visibleInView));
          },
          { rootMargin: "-54px 0px 0px 0px", threshold: 0 }
        );
        stickyIo.observe(startBtnAnchor);
      }
    } else {
      reveals.forEach((el) => el.classList.add("visible"));
    }

    // 2. Shared pure scoring, Bufferbloat, scene & interpretation logic (injected from src/logic.ts)
    /*__WIFIDOCTOR_LOGIC__*/

    let metaInfo = { country: "", city: "", asOrganization: "" };
    (async function checkExit() {
      const el = document.getElementById("exitPill");
      try {
        const res = await fetch("/api/meta?t=" + Date.now(), { cache: "no-store" });
        if (!res.ok) throw new Error();
        metaInfo = await res.json();
        const isProxy = (metaInfo.country && metaInfo.country !== "CN") || PROXY_AS_RE.test(metaInfo.asOrganization || "");
        if (isProxy) {
          el.classList.add("warn");
          el.textContent = "⚠️ 疑似代理出口（" + (metaInfo.country || "境外") + "）；受系统分流影响";
        } else {
          el.textContent = "✓ 国内多线节点就绪 · " + (metaInfo.asOrganization || "直连");
        }
      } catch (_) {
        el.textContent = "国内多线节点就绪";
      }
    })();

    // 3. Room, Mode & Context Tag Selectors (with Spring Sliding Pill)
    let currentRoom = "当前位置";
    let currentMode = "fast";
    const roomSeg = attachSegmentedIndicator(document.getElementById("roomPillTrack"), ".pill.active");
    document.querySelectorAll("#roomPills .pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#roomPills .pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentRoom = btn.dataset.room;
        roomSeg.sync(false);
      });
    });

    document.querySelectorAll("#modePills .mode-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#modePills .mode-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentMode = btn.dataset.mode || "fast";
      });
    });

    let currentPlan = "不确定";
    try {
      const savedPlan = localStorage.getItem("wifidoctor_plan") || sessionStorage.getItem("wifidoctor_plan");
      if (savedPlan) {
        const matchBtn = document.querySelector('#planPills .ctx-pill[data-plan="' + savedPlan + '"]');
        if (matchBtn) {
          document.querySelectorAll("#planPills .ctx-pill").forEach((b) => b.classList.remove("active"));
          matchBtn.classList.add("active");
          currentPlan = savedPlan;
        }
      }
    } catch (_) {}

    let currentPain = "例行体检";
    let latestRun = null;

    function buildCopyPayload() {
      if (!latestRun) return "";
      const { m, diag } = latestRun;
      const dev = isMobile ? "手机浏览器" : "电脑浏览器";
      const planMbps = parsePlanMbps(currentPlan);
      const planNote = planMbps > 0 ? ("（达标率 " + Math.min(100, Math.round((m.down / planMbps) * 100)) + "%）") : "";
      const singleInfo = m.singleDown > 0 ? ("｜单线程 " + m.singleDown + " Mbps（占多线 " + m.singleRatio + "%）") : "";
      const grade = calcGrade(m.worstLoadDelta ?? m.loadedDelta ?? 0, Boolean(m.loadedTimedOut));
      const score = calcScore(m, planMbps);
      const loadDesc = m.loadedTimedOut
        ? "负载探测超时（严重 Bufferbloat F 级，健康分 " + score + "/100）"
        : "下载负载 +" + (m.dlLoadedDelta ?? m.loadedDelta) + " ms / 上传负载 +" + (m.ulLoadedDelta ?? 0) + " ms（Bufferbloat " + grade.letter + " 级，健康分 " + score + "/100）";
      const reportLines = [
        "请用 home-network-troubleshooter (WiFidoctor) 帮我分析下面在 speedtest.dayai.vip 测出的家庭网络数据（若未安装 Skill，请严格按：1.若你具备本机终端/只读命令执行能力且测速设备为本机，请先自动做一次纯只读、不改配置、不断网的本机快检——核查网卡协商100baseTX/1000baseT与接口错误帧Ierrs/Oerrs、Wi-Fi频段速率与DFS信道、系统代理与网络扩展/TUN、DNS耗时与IPv6黑洞、网关分段与三路对照Ping，或直接执行只读快检脚本 --quick，再结合下方数据与宽带套餐基准下结论；2.区分百兆或伪千兆网线/2.4G粘连/单流掉速/上行拥塞/代理分流，未核实光猫桥接和宽带账号前绝不建议改PPPoE；3.仅在无终端权限，或涉及物理操作/路由器后台调整时，退回「每次只给1个最低成本手动验证动作」）：",
        "- 设备与位置：" + dev + "｜" + m.room,
        "- 宽带套餐与痛点：" + currentPlan + planNote + "｜" + currentPain,
        "- 国内实测：下载 " + m.down + " Mbps" + singleInfo + "｜上传 " + m.up + " Mbps｜空闲延迟 " + m.idleAvg + " ms（抖动 " + m.idleJitter + " ms，丢包 " + m.lossPct + "%）｜" + loadDesc,
        "- 自动诊断：" + diag.head,
      ];
      if (runs.length >= 2) {
        reportLines.push("- 多点/优化对比：" + runs.map((r) => r.room + " " + r.down + "M↑" + r.up + "M").join(" vs "));
      }
      latestCopyPayload = reportLines.join("\\n");
      return latestCopyPayload;
    }

    document.querySelectorAll("#planPills .ctx-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#planPills .ctx-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentPlan = btn.dataset.plan;
        try { localStorage.setItem("wifidoctor_plan", currentPlan); } catch (_) {}
        document.getElementById("copyOk").style.display = "none";
        if (latestRun) renderVerdict(latestRun.m);
      });
    });

    document.querySelectorAll("#painPills .ctx-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#painPills .ctx-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentPain = btn.dataset.pain;
        document.getElementById("copyOk").style.display = "none";
        if (latestRun) renderVerdict(latestRun.m);
      });
    });

    // 4. Multi-Origin Edge Download + Adblock-Resilient Upload + Cached-200 Ping Engine
    const OVERHEAD = 1.06;
    const PING_URLS = [
      "https://cdn.npmmirror.com/packages/is-odd/3.0.1/is-odd-3.0.1.tgz",
      "https://s4.zstatic.net/ajax/libs/normalize/8.0.1/normalize.min.css",
    ];
    // 6 distinct origins to prevent HTTP/2 TCP connection coalescing
    const DL_WORKERS = [
      "https://lf3-cdn-tos.bytegoofy.com/obj/douyin-pc-client/7044145585217083655/releases/8293088/1.0.8/win32-ia32/douyin-v1.0.8-win32-ia32-douyin.exe",
      "https://gw.alipayobjects.com/os/volans-demo/93211a67-0eed-40ff-8a48-f6c137a88781/MiniProgramStudio-3.1.3.exe",
      "https://cd.pddpic.com/android_dev/2024-06-26/06027b4121edcd1f106d992128a7124b.apk",
      "https://devtools.qiniu.com/linux/amd64/qrsctl",
      "https://cdn.npmmirror.com/packages/monaco-editor/0.52.2/monaco-editor-0.52.2.tgz",
      "https://s4.zstatic.net/ajax/libs/three.js/0.170.0/three.module.min.js",
    ];
    // HTTP/1.1 domestic CORS upload target (4 parallel TCP streams; avoids adblock-poisoned tracking domains)
    const UP_URLS = [
      "https://mbd.baidu.com/ztbox?action=zpblog",
      "https://mbd.baidu.com/ztbox?action=zpblog",
      "https://mbd.baidu.com/ztbox?action=zpblog",
      "https://mbd.baidu.com/ztbox?action=zpblog",
    ];
    const FALLBACK_UP_URL = "https://speed.cloudflare.com/__up";

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let activePingUrl = PING_URLS[0];

    async function probePing(parentSignal) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1400);
      const onAbort = () => ctrl.abort();
      if (parentSignal) {
        if (parentSignal.aborted) { clearTimeout(timer); throw new Error("aborted"); }
        parentSignal.addEventListener("abort", onAbort, { once: true });
      }
      try {
        const t0 = performance.now();
        const res = await fetch(activePingUrl, { cache: "no-store", mode: "cors", signal: ctrl.signal });
        if (!res.ok) throw new Error("ping " + res.status);
        await res.arrayBuffer();
        return performance.now() - t0;
      } finally {
        clearTimeout(timer);
        if (parentSignal) parentSignal.removeEventListener("abort", onAbort);
      }
    }

    function calcStats(arr) {
      if (!arr.length) return { min: 0, avg: 0, max: 0, jitter: 0, count: 0 };
      const s = [...arr].sort((a, b) => a - b);
      const avg = s.reduce((a, b) => a + b, 0) / s.length;
      let diff = 0;
      for (let i = 1; i < arr.length; i++) diff += Math.abs(arr[i] - arr[i - 1]);
      return {
        min: +s[0].toFixed(1),
        avg: +avg.toFixed(1),
        max: +s[s.length - 1].toFixed(1),
        jitter: +(arr.length > 1 ? diff / (arr.length - 1) : 0).toFixed(1),
        count: arr.length,
      };
    }

    const gaugeNum = document.getElementById("gaugeNum");
    const gaugeSub = document.getElementById("gaugeSub");
    const progWrap = document.getElementById("progWrap");
    const progFill = document.getElementById("progFill");

    const gaugeSpring = new AppleSpring({
      value: 0,
      damping: 1.0,
      response: 0.28,
      precision: 0.08,
      velocityPrecision: 0.4,
      onUpdate: function (v) {
        gaugeNum.textContent = Math.max(0, v).toFixed(1);
      }
    });
    function setGaugeSmooth(val, immediate) {
      const target = Math.max(0, Number(val) || 0);
      if (immediate || prefersReducedMotion()) {
        gaugeSpring.jump(target);
        gaugeNum.textContent = target.toFixed(1);
        return;
      }
      gaugeSpring.setTarget(target, { damping: 1.0, response: 0.28 });
    }

    // Real-time chronological dual-scale scrubbable speed wave (Single -> Multi -> Upload)
    const waveState = {
      domReady: false,
      svg: null,
      singlePath: null,
      multiPath: null,
      ulPath: null,
      divMulti: null,
      divUp: null,
      scrubLine: null,
      activeDot: null,
      points: [],
      coords: [],
      dlPeak: 10,
      ulPeak: 10,
      activeIdx: 0,
      isScrubbing: false
    };
    const WAVE_W = 460, WAVE_H = 108, WAVE_PAD_L = 12, WAVE_PAD_R = 12, WAVE_PAD_T = 12, WAVE_PAD_B = 18;
    const WAVE_PLOT_W = WAVE_W - WAVE_PAD_L - WAVE_PAD_R;
    const WAVE_PLOT_H = WAVE_H - WAVE_PAD_T - WAVE_PAD_B;
    const PHASE_META = {
      single: { label: "单线程下载", color: "#38bdf8" },
      multi: { label: "多线并发下载", color: "#2997ff" },
      up: { label: "上行压测", color: "#30d158" }
    };

    function initWaveDom() {
      const svg = document.getElementById("speedWaveSvg");
      if (!svg || waveState.domReady) return;
      const ns = "http://www.w3.org/2000/svg";
      function mk(tag, attrs) {
        const n = document.createElementNS(ns, tag);
        for (const k in attrs) n.setAttribute(k, String(attrs[k]));
        return n;
      }
      svg.replaceChildren();
      [0.25, 0.5, 0.75].forEach((r) => {
        const y = (WAVE_PAD_T + WAVE_PLOT_H * r).toFixed(1);
        svg.appendChild(mk("line", { x1: WAVE_PAD_L, x2: WAVE_W - WAVE_PAD_R, y1: y, y2: y, stroke: "rgba(255,255,255,0.07)" }));
      });
      waveState.divMulti = mk("line", { x1: -10, x2: -10, y1: WAVE_PAD_T, y2: WAVE_PAD_T + WAVE_PLOT_H, stroke: "rgba(56,189,248,0.28)", "stroke-dasharray": "3 3", "stroke-width": "1" });
      waveState.divUp = mk("line", { x1: -10, x2: -10, y1: WAVE_PAD_T, y2: WAVE_PAD_T + WAVE_PLOT_H, stroke: "rgba(48,209,88,0.34)", "stroke-dasharray": "3 3", "stroke-width": "1" });
      waveState.singlePath = mk("path", { fill: "none", stroke: "#38bdf8", "stroke-width": "2.2", "stroke-linecap": "round", "stroke-linejoin": "round" });
      waveState.multiPath = mk("path", { fill: "none", stroke: "#2997ff", "stroke-width": "2.6", "stroke-linecap": "round", "stroke-linejoin": "round" });
      waveState.ulPath = mk("path", { fill: "none", stroke: "#30d158", "stroke-width": "2.6", "stroke-linecap": "round", "stroke-linejoin": "round" });
      waveState.scrubLine = mk("line", { x1: WAVE_PAD_L, x2: WAVE_PAD_L, y1: WAVE_PAD_T, y2: WAVE_PAD_T + WAVE_PLOT_H, stroke: "rgba(255,255,255,0.45)", "stroke-width": "1.2" });
      waveState.activeDot = mk("circle", { cx: WAVE_PAD_L, cy: WAVE_PAD_T + WAVE_PLOT_H, r: "4.5", fill: "#2997ff", stroke: "#07090e", "stroke-width": "2" });
      svg.append(waveState.divMulti, waveState.divUp, waveState.singlePath, waveState.multiPath, waveState.ulPath, waveState.scrubLine, waveState.activeDot);
      waveState.svg = svg;
      waveState.domReady = true;
    }

    function updateWaveScrubUI() {
      const n = waveState.points.length;
      if (!waveState.domReady || n < 2) return;
      const idx = clamp(Math.round(waveState.activeIdx), 0, n - 1);
      const pt = waveState.points[idx];
      const coord = waveState.coords[idx];
      if (!pt || !coord) return;
      const meta = PHASE_META[pt.phase] || PHASE_META.multi;
      waveState.scrubLine.setAttribute("x1", coord.x.toFixed(1));
      waveState.scrubLine.setAttribute("x2", coord.x.toFixed(1));
      waveState.scrubLine.setAttribute("stroke", waveState.isScrubbing ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.28)");
      waveState.activeDot.setAttribute("cx", coord.x.toFixed(1));
      waveState.activeDot.setAttribute("cy", coord.y.toFixed(1));
      waveState.activeDot.setAttribute("fill", meta.color);
      const scaleNote = waveState.ulPeak > 0 && waveState.points.some((p) => p.phase === "up")
        ? (" · 标尺 下行峰 " + Math.round(waveState.dlPeak) + "M / 上行峰 " + Math.round(waveState.ulPeak) + "M")
        : "";
      document.getElementById("waveScrubText").innerHTML =
        meta.label + " <strong>" + pt.mbps.toFixed(1) + " Mbps</strong>" + scaleNote;
    }

    function renderChronoWave(points) {
      const box = document.getElementById("speedWaveBox");
      if (!box) return;
      initWaveDom();
      box.hidden = false;
      const n = points.length;
      if (n < 2) {
        waveState.singlePath.setAttribute("d", "");
        waveState.multiPath.setAttribute("d", "");
        waveState.ulPath.setAttribute("d", "");
        waveState.divMulti.setAttribute("x1", "-10");
        waveState.divMulti.setAttribute("x2", "-10");
        waveState.divUp.setAttribute("x1", "-10");
        waveState.divUp.setAttribute("x2", "-10");
        return;
      }
      const dlVals = points.filter((p) => p.phase !== "up").map((p) => p.mbps);
      const ulVals = points.filter((p) => p.phase === "up").map((p) => p.mbps);
      const dlPeak = Math.max(10, ...dlVals) * 1.12;
      const ulPeak = Math.max(5, ...(ulVals.length ? ulVals : [10])) * 1.15;
      const toX = (i) => WAVE_PAD_L + (i / Math.max(1, n - 1)) * WAVE_PLOT_W;
      const toY = (pt) => {
        const denom = pt.phase === "up" ? ulPeak : dlPeak;
        return WAVE_PAD_T + WAVE_PLOT_H - clamp(pt.mbps / denom, 0, 1) * WAVE_PLOT_H;
      };
      const coords = points.map((pt, i) => ({ x: toX(i), y: toY(pt), phase: pt.phase }));
      const buildSeg = (targetPhase, bridgePrev) => {
        let d = "";
        let started = false;
        for (let i = 0; i < coords.length; i++) {
          if (coords[i].phase === targetPhase) {
            if (!started) {
              if (bridgePrev && i > 0 && coords[i - 1].phase !== "up") {
                d += "M" + coords[i - 1].x.toFixed(1) + " " + coords[i - 1].y.toFixed(1) + " L" + coords[i].x.toFixed(1) + " " + coords[i].y.toFixed(1);
              } else {
                d += "M" + coords[i].x.toFixed(1) + " " + coords[i].y.toFixed(1);
              }
              started = true;
            } else {
              d += " L" + coords[i].x.toFixed(1) + " " + coords[i].y.toFixed(1);
            }
          }
        }
        return d;
      };

      const firstMulti = coords.findIndex((c) => c.phase === "multi");
      const firstUp = coords.findIndex((c) => c.phase === "up");
      const setDiv = (el, idx) => {
        const x = idx > 0 ? coords[idx].x.toFixed(1) : "-10";
        el.setAttribute("x1", x);
        el.setAttribute("x2", x);
      };
      setDiv(waveState.divMulti, firstMulti);
      setDiv(waveState.divUp, firstUp);

      waveState.singlePath.setAttribute("d", buildSeg("single", false));
      waveState.multiPath.setAttribute("d", buildSeg("multi", true));
      waveState.ulPath.setAttribute("d", buildSeg("up", false));

      waveState.points = points;
      waveState.coords = coords;
      waveState.dlPeak = dlPeak / 1.12;
      waveState.ulPeak = ulVals.length ? (ulPeak / 1.15) : 0;
      if (!waveState.isScrubbing) waveState.activeIdx = n - 1;
      updateWaveScrubUI();
    }

    (function bindWaveScrub() {
      const area = document.getElementById("speedWaveTouch");
      if (!area) return;
      let pid = null;
      function scrubX(clientX) {
        if (!waveState.svg || waveState.points.length < 2) return;
        const rect = waveState.svg.getBoundingClientRect();
        if (!rect.width) return;
        const sx = ((clientX - rect.left) / rect.width) * WAVE_W;
        const ratio = clamp((sx - WAVE_PAD_L) / WAVE_PLOT_W, 0, 1);
        waveState.activeIdx = Math.round(ratio * (waveState.points.length - 1));
        updateWaveScrubUI();
      }
      area.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        pid = e.pointerId;
        waveState.isScrubbing = true;
        try { area.setPointerCapture(e.pointerId); } catch (_) {}
        scrubX(e.clientX);
      });
      area.addEventListener("pointermove", (e) => { if (pid === e.pointerId) scrubX(e.clientX); });
      function end(e) {
        if (pid !== null && e.pointerId !== undefined && pid !== e.pointerId) return;
        pid = null;
        waveState.isScrubbing = false;
        updateWaveScrubUI();
      }
      area.addEventListener("pointerup", end);
      area.addEventListener("pointercancel", end);
    })();

    async function runIdlePing() {
      activePingUrl = PING_URLS[0];
      try {
        await probePing();
      } catch (_) {
        activePingUrl = PING_URLS[1];
      }
      const pings = [];
      let lost = 0;
      for (let i = 0; i < 6; i++) {
        try {
          const ms = await probePing();
          if (i > 0) pings.push(ms);
        } catch (_) {
          if (i === 0 && activePingUrl === PING_URLS[0]) activePingUrl = PING_URLS[1];
          if (i > 0) lost += 1;
        }
        progFill.style.width = (8 + i * 2) + "%";
        await sleep(30);
      }
      const lossPct = Math.round((lost / 5) * 100);
      return { stats: calcStats(pings), lossPct, offline: pings.length === 0 && lossPct === 100 };
    }

    async function runDownload(liveTimeline, precise) {
      const controller = new AbortController();
      const singleTargetMs = precise ? 2400 : 1150;
      const singleWarmupMs = precise ? 350 : 250;
      const singleMaxWaitMs = precise ? 3200 : 1650;
      const multiDurMs = precise ? 4500 : 1950;
      const multiWarmupMs = 300;
      const tStart = performance.now();
      let firstByteAt = null;
      let singleWarmupAt = null;
      let singleEndAt = null;
      let singleCountedBytes = 0;
      let multiStartAt = null;
      let multiWarmupAt = null;
      let multiCountedBytes = 0;
      let allBytes = 0;
      let phase = "single";
      let singleDown = 0;
      let running = true;
      const samples = [];
      const loadedPings = [];
      let loadPinger = null;
      let multiTimer = null;
      let endTimer = null;

      function finalizeSingle(now) {
        if (phase !== "single") return;
        phase = "multi";
        multiStartAt = now;
        if (singleCountedBytes > 0) {
          const sec1 = Math.max(0.25, ((singleEndAt || now) - (singleWarmupAt || (firstByteAt || tStart) + singleWarmupMs)) / 1000);
          singleDown = +((singleCountedBytes * 8 * OVERHEAD) / (sec1 * 1e6)).toFixed(1);
        }
      }

      function recordBytes(len, now) {
        allBytes += len;
        if (firstByteAt === null) {
          firstByteAt = now;
          // Anchor single-stream duration from TTFB so TLS handshake never eats sampling window
          if (multiTimer) {
            clearTimeout(multiTimer);
            const remainSingle = Math.max(250, singleTargetMs);
            multiTimer = setTimeout(launchMultiPhase, remainSingle);
          }
        }
        if (phase === "single") {
          if (now - firstByteAt >= singleWarmupMs) {
            if (singleWarmupAt === null) singleWarmupAt = now;
            singleCountedBytes += len;
            singleEndAt = now;
          }
        } else if (multiStartAt !== null && now - multiStartAt >= multiWarmupMs) {
          if (multiWarmupAt === null) multiWarmupAt = now;
          multiCountedBytes += len;
        }
      }

      const estTotalMs = singleTargetMs + multiDurMs + 200;
      const uiTicker = setInterval(() => {
        if (!running) return;
        const now = performance.now();
        samples.push({ t: now, bytes: allBytes });
        while (samples.length > 2 && now - samples[0].t > 900) samples.shift();
        if (samples.length >= 2) {
          const spanSec = Math.max(0.22, (now - samples[0].t) / 1000);
          const mbps = ((allBytes - samples[0].bytes) * 8 * OVERHEAD) / (spanSec * 1e6);
          liveTimeline.push({ phase: phase, mbps: mbps });
          renderChronoWave(liveTimeline);
          setGaugeSmooth(mbps, false);
        }
        progFill.style.width = Math.min(68, 20 + Math.round(((now - tStart) / estTotalMs) * 48)) + "%";
      }, 120);

      async function worker(url) {
        while (running) {
          try {
            const res = await fetch(url, { cache: "no-store", mode: "cors", signal: controller.signal });
            if (!res.ok || !res.body) break;
            const reader = res.body.getReader();
            while (running) {
              const { done, value } = await reader.read();
              if (done) break;
              recordBytes(value.byteLength, performance.now());
            }
          } catch (_) {
            if (!running) break;
            break;
          }
        }
      }

      async function singleLeader() {
        const candidates = [DL_WORKERS[0], DL_WORKERS[1], DL_WORKERS[4]];
        for (const url of candidates) {
          if (!running) break;
          let gotData = false;
          while (running) {
            try {
              const res = await fetch(url, { cache: "no-store", mode: "cors", signal: controller.signal });
              if (!res.ok || !res.body) break;
              const reader = res.body.getReader();
              while (running) {
                const { done, value } = await reader.read();
                if (done) break;
                gotData = true;
                recordBytes(value.byteLength, performance.now());
              }
            } catch (_) {
              if (!running) break;
              break;
            }
          }
          if (gotData) break;
        }
      }

      let resolveMulti = null;
      const multiTask = new Promise((r) => { resolveMulti = r; });

      function stopAll() {
        clearTimeout(multiTimer);
        clearTimeout(endTimer);
        running = false;
        finalizeSingle(performance.now());
        controller.abort();
        if (resolveMulti) resolveMulti();
      }

      function launchMultiPhase() {
        if (!running || phase !== "single") return;
        finalizeSingle(performance.now());
        gaugeSub.textContent = "[" + currentRoom + "] 2/3 正在拉满多线下载与负载延迟...";
        loadPinger = setInterval(async () => {
          if (!running) return;
          try { loadedPings.push(await probePing(controller.signal)); } catch (_) {}
        }, 300);
        endTimer = setTimeout(stopAll, multiDurMs);
        Promise.all(DL_WORKERS.slice(1).map((u) => worker(u))).then(() => {
          if (!running && resolveMulti) resolveMulti();
        });
      }

      const singleTask = singleLeader();
      multiTimer = setTimeout(launchMultiPhase, singleMaxWaitMs);

      await Promise.all([singleTask, multiTask]);
      if (loadPinger) clearInterval(loadPinger);
      clearInterval(uiTicker);

      if (multiCountedBytes === 0 && allBytes > 0) {
        multiCountedBytes = allBytes;
        multiWarmupAt = firstByteAt || tStart;
      }
      const sec = Math.max(0.4, (performance.now() - (multiWarmupAt || (multiStartAt || tStart) + multiWarmupMs)) / 1000);
      return {
        mbps: allBytes > 0 ? +((multiCountedBytes * 8 * OVERHEAD) / (sec * 1e6)).toFixed(1) : 0,
        singleDown,
        loaded: calcStats(loadedPings),
        loadedCount: loadedPings.length,
      };
    }

    // Lazy-allocate 256 KB incompressible random blob only when upload starts (fast ACK + zero page-load overhead)
    let cachedUpBlob = null;
    function getUpBlob() {
      if (cachedUpBlob) return cachedUpBlob;
      const upRaw = new Uint8Array(256 * 1024);
      for (let off = 0; off < upRaw.length; off += 65536) {
        crypto.getRandomValues(upRaw.subarray(off, off + 65536));
      }
      cachedUpBlob = new Blob([upRaw], { type: "text/plain" });
      return cachedUpBlob;
    }

    async function runUpload(liveTimeline, precise) {
      const controller = new AbortController();
      const totalMs = precise ? 3800 : 2200;
      const warmupMs = 300;
      const tStart = performance.now();
      let warmupAt = null;
      let ackedBytes = 0;
      let countedAckedBytes = 0;
      let inflightBytes = 0;
      let running = true;
      const xhrs = new Set();
      const samples = [];
      const upLoadedPings = [];

      const upLoadPinger = setInterval(async () => {
        if (!running) return;
        try { upLoadedPings.push(await probePing(controller.signal)); } catch (_) {}
      }, 320);

      const uiTicker = setInterval(() => {
        if (!running) return;
        const now = performance.now();
        // Display acked bytes + conservatively capped in-flight progress (avoids SO_SNDBUF burst spike)
        const curTotal = ackedBytes + Math.min(inflightBytes, 256 * 1024);
        samples.push({ t: now, bytes: curTotal });
        while (samples.length > 2 && now - samples[0].t > 900) samples.shift();
        if (samples.length >= 2) {
          const spanSec = Math.max(0.2, (now - samples[0].t) / 1000);
          const mbps = ((curTotal - samples[0].bytes) * 8 * OVERHEAD) / (spanSec * 1e6);
          liveTimeline.push({ phase: "up", mbps: mbps });
          renderChronoWave(liveTimeline);
          setGaugeSmooth(mbps, false);
        }
        progFill.style.width = Math.min(98, 70 + Math.round(((now - tStart) / totalMs) * 28)) + "%";
      }, 120);

      function sendOne(url) {
        return new Promise((resolve) => {
          if (!running) { resolve(false); return; }
          const blob = getUpBlob();
          const xhr = new XMLHttpRequest();
          xhrs.add(xhr);
          let localLoaded = 0;
          xhr.open("POST", url, true);
          xhr.setRequestHeader("Content-Type", "text/plain");
          xhr.upload.onprogress = (ev) => {
            if (!running) return;
            const delta = Math.max(0, ev.loaded - localLoaded);
            localLoaded = ev.loaded;
            inflightBytes += delta;
          };
          const cleanupXhr = () => {
            inflightBytes = Math.max(0, inflightBytes - localLoaded);
            xhrs.delete(xhr);
          };
          xhr.onload = () => {
            cleanupXhr();
            const ok = xhr.status >= 200 && xhr.status < 400;
            if (ok) {
              const now = performance.now();
              ackedBytes += blob.size;
              if (now - tStart >= warmupMs) {
                if (warmupAt === null) warmupAt = now;
                countedAckedBytes += blob.size;
              }
            }
            resolve(ok);
          };
          xhr.onerror = () => { cleanupXhr(); resolve(false); };
          xhr.onabort = () => { cleanupXhr(); resolve(false); };
          xhr.send(blob);
        });
      }

      const stopPromise = sleep(totalMs).then(() => {
        running = false;
        controller.abort();
        xhrs.forEach((x) => { try { x.abort(); } catch (_) {} });
      });

      async function worker(url) {
        let curUrl = url;
        let fails = 0;
        while (running) {
          const ok = await sendOne(curUrl);
          if (!ok && running) {
            fails += 1;
            if (fails >= 2 && curUrl !== FALLBACK_UP_URL) {
              curUrl = FALLBACK_UP_URL;
            } else if (fails >= 3) {
              break;
            }
          }
        }
      }

      await Promise.race([
        stopPromise,
        Promise.all(UP_URLS.map((u) => worker(u))).then(() => stopPromise),
      ]);
      clearInterval(upLoadPinger);
      clearInterval(uiTicker);

      if (countedAckedBytes === 0 && ackedBytes > 0) {
        countedAckedBytes = ackedBytes;
        warmupAt = tStart;
      }
      const sec = Math.max(0.35, (performance.now() - (warmupAt || tStart + warmupMs)) / 1000);
      return {
        mbps: ackedBytes > 0 ? +((countedAckedBytes * 8 * OVERHEAD) / (sec * 1e6)).toFixed(1) : 0,
        loaded: calcStats(upLoadedPings),
        loadedCount: upLoadedPings.length,
      };
    }

    // 5. Render Scenes, History, Verdict & Canvas Share Card
    function renderScenes(m) {
      const items = evaluateScenes(m);
      document.getElementById("sceneRow").innerHTML = items.map((it) => {
        return '<span class="sc-pill ' + it.level + '">' + it.name + '·' + it.text + '</span>';
      }).join("");
    }

    let runs = [];
    try {
      const saved = localStorage.getItem("wifidoctor_v4_runs") || sessionStorage.getItem("netdoc_v3_runs");
      if (saved) runs = JSON.parse(saved);
    } catch (_) {}

    function renderCompare() {
      const el = document.getElementById("cmpLine");
      if (!runs.length) { el.classList.remove("show"); el.innerHTML = ""; return; }
      let note = "";
      if (runs.length === 1) {
        note = "已记录「" + runs[0].room + "：下载 " + runs[0].down + "M / 上传 " + runs[0].up + "M」。点击「换个房间再测对比」或整改后「再测一次」，即可一键生成前后对比图。";
      } else {
        const sorted = [...runs].sort((a, b) => b.down - a.down);
        const best = sorted[0], worst = sorted[sorted.length - 1];
        note = "对比记录（" + runs.length + "次）：" + runs.map((r) => r.room + " " + r.down + "M↑" + r.up + "M").join(" vs ");
        if (best.down > 0 && best !== worst) {
          const drop = Math.round(((best.down - worst.down) / best.down) * 100);
          note += " → 最高/最低差 " + drop + "%。";
        }
      }
      el.classList.add("show");
      el.textContent = note;
      const clr = document.createElement("button");
      clr.type = "button";
      clr.className = "cmp-clear";
      clr.textContent = "清空对比";
      clr.addEventListener("click", () => {
        runs = [];
        try { localStorage.removeItem("wifidoctor_v4_runs"); sessionStorage.removeItem("netdoc_v3_runs"); } catch (_) {}
        renderCompare();
      });
      el.appendChild(clr);
    }
    renderCompare();

    function renderVerdict(m) {
      const diag = interpret(m, { isMobile, currentPlan, metaInfo });
      const planMbps = parsePlanMbps(currentPlan);
      const grade = calcGrade(m.worstLoadDelta ?? m.loadedDelta ?? 0, Boolean(m.loadedTimedOut));
      const score = calcScore(m, planMbps);

      const vCard = document.getElementById("verdictCard");
      vCard.className = "verdict-card " + diag.level;
      const lamp = document.getElementById("lampTag");
      lamp.className = "lamp " + diag.level;
      lamp.textContent = diag.lamp;
      document.getElementById("scoreTag").textContent = "健康分 " + score;
      const gTag = document.getElementById("gradeTag");
      gTag.className = "grade-tag " + grade.level;
      gTag.textContent = "Bufferbloat " + grade.letter + (grade.timedOut ? " (超时)" : "");
      document.getElementById("verdictHead").textContent = diag.head;
      document.getElementById("verdictDesc").textContent = diag.desc;
      renderScenes(m);

      document.getElementById("bridgeTitle").textContent = diag.bridgeTitle;
      document.getElementById("bridgeWhy").textContent = diag.bridgeWhy;
      document.getElementById("nextList").innerHTML = diag.steps.map((s) => "<li>" + s + "</li>").join("");

      latestRun = { m, diag, score, grade: grade.letter };
      buildCopyPayload();
      return latestRun;
    }

    function renderShareCard() {
      if (!latestRun) return null;
      const { m, diag, score, grade } = latestRun;
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1440;
      const ctx = canvas.getContext("2d");

      function rr(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      }
      function wrap(text, x, y, maxW, lh, maxLines) {
        let line = "", lines = 0;
        for (const ch of text) {
          const test = line + ch;
          if (ctx.measureText(test).width > maxW && line) {
            ctx.fillText(line, x, y + lines * lh);
            lines++;
            if (lines >= maxLines) return;
            line = ch;
          } else {
            line = test;
          }
        }
        if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lh);
      }

      const bgGrad = ctx.createLinearGradient(0, 0, 0, 1440);
      bgGrad.addColorStop(0, "#0b1220");
      bgGrad.addColorStop(1, "#06080f");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1080, 1440);

      const accent = diag.level === "good" ? "#30d158" : (diag.level === "warn" ? "#ff9f0a" : "#ff453a");
      ctx.fillStyle = "#60a5fa";
      ctx.font = "bold 36px -apple-system, PingFang SC, sans-serif";
      ctx.fillText("WiFidoctor · 家庭网络体检成绩单", 72, 98);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "26px -apple-system, PingFang SC, sans-serif";
      const dev = isMobile ? "手机浏览器" : "电脑浏览器";
      const nowStr = new Date().toLocaleString("zh-CN", { hour12: false });
      ctx.fillText(dev + "｜" + m.room + "｜套餐：" + currentPlan + "｜" + nowStr, 72, 146);

      // Score & Verdict Banner
      rr(72, 186, 936, 260, 28);
      ctx.fillStyle = "#111827";
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.font = "bold 104px -apple-system, PingFang SC, sans-serif";
      const scoreStr = String(score);
      ctx.fillText(scoreStr, 112, 306);
      const scoreW = ctx.measureText(scoreStr).width;
      ctx.font = "bold 28px -apple-system, PingFang SC, sans-serif";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("/ 100 健康分", Math.round(112 + scoreW + 18), 298);

      rr(710, 218, 260, 56, 28);
      ctx.fillStyle = "rgba(41, 151, 255, 0.18)";
      ctx.fill();
      ctx.fillStyle = "#93c5fd";
      ctx.font = "bold 26px -apple-system, PingFang SC, sans-serif";
      ctx.fillText("Bufferbloat " + grade, 742, 255);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 32px -apple-system, PingFang SC, sans-serif";
      wrap(diag.head, 112, 366, 856, 42, 2);

      // 4 Metric Tiles
      const tiles = [
        { k: "国内下载（多线程）", v: m.down + " Mbps", s: m.singleDown > 0 ? ("单线程 " + m.singleDown + "M (" + m.singleRatio + "%)") : "多线并发实测" },
        { k: "国内真实上传", v: m.up + " Mbps", s: "上行决定语音/游戏排队" },
        { k: "空闲延迟 / 抖动", v: m.idleAvg + " ms", s: "抖动 " + m.idleJitter + " ms · 丢包 " + m.lossPct + "%" },
        { k: "负载延迟增幅", v: "+" + (m.worstLoadDelta ?? m.loadedDelta) + " ms", s: "下载+" + (m.dlLoadedDelta ?? m.loadedDelta) + " / 上传+" + (m.ulLoadedDelta ?? 0) + "ms" },
      ];
      tiles.forEach((t, idx) => {
        const col = idx % 2, row = Math.floor(idx / 2);
        const tx = 72 + col * 480, ty = 482 + row * 194;
        rr(tx, ty, 456, 170, 22);
        ctx.fillStyle = "#0f172a";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#94a3b8";
        ctx.font = "24px -apple-system, PingFang SC, sans-serif";
        ctx.fillText(t.k, tx + 28, ty + 48);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 46px -apple-system, PingFang SC, sans-serif";
        ctx.fillText(t.v, tx + 28, ty + 108);
        ctx.fillStyle = "#60a5fa";
        ctx.font = "22px -apple-system, PingFang SC, sans-serif";
        ctx.fillText(t.s, tx + 28, ty + 146);
      });

      // Compare / Optimization Before vs After OR Diagnostic Advice Box
      rr(72, 886, 936, 360, 26);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.strokeStyle = "rgba(48, 209, 88, 0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (runs.length >= 2) {
        const first = runs[0], last = runs[runs.length - 1];
        const firstScore = calcScore(first, parsePlanMbps(currentPlan));
        ctx.fillStyle = "#4ade80";
        ctx.font = "bold 30px -apple-system, PingFang SC, sans-serif";
        ctx.fillText("优化前后 / 多房间实测对比（共 " + runs.length + " 次）", 108, 944);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "28px -apple-system, PingFang SC, sans-serif";
        ctx.fillText("基准 [" + first.room + "]：下载 " + first.down + "M · 上传 " + first.up + "M · 健康分 " + firstScore, 108, 1012);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 34px -apple-system, PingFang SC, sans-serif";
        ctx.fillText("最新 [" + last.room + "]：下载 " + last.down + "M · 上传 " + last.up + "M · 健康分 " + score, 108, 1072);
        const diffPct = first.down > 0 ? Math.round(((last.down - first.down) / first.down) * 100) : 0;
        const diffSign = diffPct >= 0 ? "+" : "";
        ctx.fillStyle = diffPct >= 0 ? "#4ade80" : "#fbbf24";
        ctx.font = "bold 30px -apple-system, PingFang SC, sans-serif";
        ctx.fillText("下载变化：" + diffSign + diffPct + "%   ｜   负载延迟：+" + (first.worstLoadDelta ?? first.loadedDelta ?? 0) + "ms → +" + (last.worstLoadDelta ?? last.loadedDelta ?? 0) + "ms", 108, 1142);
      } else {
        ctx.fillStyle = "#60a5fa";
        ctx.font = "bold 30px -apple-system, PingFang SC, sans-serif";
        ctx.fillText("白话诊断与唯一下一步建议", 108, 944);
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "27px -apple-system, PingFang SC, sans-serif";
        wrap(diag.desc, 108, 1004, 864, 40, 3);
        ctx.fillStyle = "#4ade80";
        ctx.font = "bold 26px -apple-system, PingFang SC, sans-serif";
        wrap("建议先做：" + (diag.steps[0] || ""), 108, 1146, 864, 38, 2);
      }

      // Footer
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 26px -apple-system, PingFang SC, sans-serif";
      const shareOrigin = location.protocol === "https:" && location.hostname.endsWith(".dayai.vip") ? location.origin : "https://speedtest.dayai.vip";
      ctx.fillText("实测入口：" + shareOrigin, 72, 1326);
      ctx.font = "24px -apple-system, PingFang SC, sans-serif";
      ctx.fillText("开源 AI 排障工具 WiFidoctor：https://github.com/bxfzzti/WiFidoctor", 72, 1372);

      return { dataUrl: canvas.toDataURL("image/png"), canvas };
    }

    let latestCopyPayload = "";
    let latestShareCanvas = null;
    const btnStart = document.getElementById("btnStart");

    btnStart.addEventListener("click", async () => {
      btnStart.disabled = true;
      btnStart.textContent = "测速中...";
      progWrap.style.display = "block";
      progFill.style.width = "6%";
      setGaugeSmooth(0, true);
      document.getElementById("copyOk").style.display = "none";
      const liveTimeline = [];
      const precise = currentMode === "precise";
      renderChronoWave(liveTimeline);

      try {
        gaugeSub.textContent = "[" + currentRoom + "] 1/3 正在测国内边缘延迟...";
        const pingRes = await runIdlePing();

        let dlRes = { mbps: 0, singleDown: 0, loaded: { avg: 0, max: 0, count: 0 }, loadedCount: 0 };
        let ulRes = { mbps: 0, loaded: { avg: 0, max: 0, count: 0 }, loadedCount: 0 };

        if (!pingRes.offline) {
          gaugeSub.textContent = "[" + currentRoom + "] 2/3 正在测单线程抗丢包（随后原地拉满多线）...";
          dlRes = await runDownload(liveTimeline, precise);

          gaugeSub.textContent = "[" + currentRoom + "] 3/3 正在测国内真实上传与上行 Bufferbloat...";
          ulRes = await runUpload(liveTimeline, precise);
        }

        const dlLoadedDelta = dlRes.loadedCount > 0 ? Math.max(0, +(dlRes.loaded.avg - pingRes.stats.avg).toFixed(1)) : 0;
        const ulLoadedDelta = ulRes.loadedCount > 0 ? Math.max(0, +(ulRes.loaded.avg - pingRes.stats.avg).toFixed(1)) : 0;
        const loadedTimedOut = !pingRes.offline && dlRes.mbps > 0 && dlRes.loadedCount === 0 && ulRes.loadedCount === 0;
        const worstLoadDelta = loadedTimedOut ? 999 : Math.max(dlLoadedDelta, ulLoadedDelta);
        const singleDown = dlRes.singleDown > 0 ? dlRes.singleDown : 0;
        const singleRatio = dlRes.mbps > 0 && singleDown > 0 ? Math.min(100, Math.round((singleDown / dlRes.mbps) * 100)) : 0;
        const upMbps = ulRes.mbps;
        const grade = calcGrade(worstLoadDelta, loadedTimedOut);

        progFill.style.width = "100%";
        setGaugeSmooth(dlRes.mbps, true);
        gaugeSub.textContent = pingRes.offline
          ? "[" + currentRoom + "] 边缘延迟探针全部超时，疑似断网或被代理/广告规则拦截"
          : "[" + currentRoom + "] 测速完成（下载 " + dlRes.mbps + " Mbps · 单线程 " + singleDown + " Mbps · 上传 " + upMbps + " Mbps）";
        const stickyTextEl = document.getElementById("stickyBarText");
        if (stickyTextEl) {
          stickyTextEl.innerHTML = "[" + currentRoom + "] 下载 <strong>" + dlRes.mbps + "M</strong> · 上传 <strong>" + upMbps + "M</strong> · 延迟 " + pingRes.stats.avg + "ms";
        }
        renderChronoWave(liveTimeline);

        const m = {
          room: currentRoom,
          down: dlRes.mbps,
          singleDown,
          singleRatio,
          up: upMbps,
          idleAvg: pingRes.stats.avg,
          idleJitter: pingRes.stats.jitter,
          loadedAvg: dlRes.loaded.avg,
          loadedMax: dlRes.loaded.max,
          dlLoadedDelta,
          ulLoadedDelta,
          worstLoadDelta,
          loadedDelta: worstLoadDelta,
          loadedTimedOut,
          dlLoadedCount: dlRes.loadedCount,
          ulLoadedCount: ulRes.loadedCount,
          lossPct: pingRes.lossPct,
        };

        document.getElementById("mDown").textContent = m.down;
        document.getElementById("mSingleSub").textContent = singleDown > 0 ? ("单线程 " + singleDown + " Mbps（占多线 " + singleRatio + "%）") : "";
        document.getElementById("mUp").textContent = m.up;
        document.getElementById("mPing").textContent = m.idleAvg + " / " + m.idleJitter;
        document.getElementById("mLoad").textContent = loadedTimedOut ? "超时" : ("+" + worstLoadDelta);
        document.getElementById("mLoadSub").textContent = loadedTimedOut
          ? "满载探针全部超时 · 评级 F"
          : ("下载+" + dlLoadedDelta + " / 上传+" + ulLoadedDelta + "ms · 评级 " + grade.letter);

        runs.push(m);
        if (runs.length > 6) runs = runs.slice(-6);
        try {
          localStorage.setItem("wifidoctor_v4_runs", JSON.stringify(runs));
          sessionStorage.setItem("netdoc_v3_runs", JSON.stringify(runs));
        } catch (_) {}
        renderCompare();

        document.getElementById("copyOk").style.display = "none";
        const fbEl = document.getElementById("copyFallback");
        if (fbEl) fbEl.hidden = true;
        renderVerdict(m);

        const resArea = document.getElementById("resultArea");
        resArea.classList.add("show");
        btnStart.textContent = "再测一次";
      } catch (e) {
        gaugeSub.textContent = "测速中断：" + (e && e.message ? e.message : "请重试");
        btnStart.textContent = "重新测速";
      } finally {
        btnStart.disabled = false;
      }
    });

    function showToast(msg) {
      const t = document.getElementById("toast");
      if (!t) return;
      t.textContent = msg;
      t.classList.add("show");
      clearTimeout(showToast._timer);
      showToast._timer = setTimeout(() => t.classList.remove("show"), 2400);
    }

    async function copyTextReliable(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function" && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch (_) {}
      }
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;";
        document.body.appendChild(ta);
        ta.focus({ preventScroll: true });
        ta.select();
        ta.setSelectionRange(0, text.length);
        const ok = document.execCommand("copy");
        ta.remove();
        return Boolean(ok);
      } catch (_) {
        return false;
      }
    }

    const btnCopyAI = document.getElementById("btnCopyAI");
    let copyBtnTimer = 0;
    btnCopyAI.addEventListener("click", async () => {
      buildCopyPayload();
      if (!latestCopyPayload) return;
      const ok = await copyTextReliable(latestCopyPayload);
      const copyOkEl = document.getElementById("copyOk");
      const fbEl = document.getElementById("copyFallback");
      const fbTa = document.getElementById("copyFallbackText");
      if (ok) {
        if (fbEl) fbEl.hidden = true;
        if (copyOkEl) copyOkEl.style.display = "block";
        btnCopyAI.textContent = "✓ 已复制，去粘贴给 AI";
        btnCopyAI.classList.add("copied");
        clearTimeout(copyBtnTimer);
        copyBtnTimer = setTimeout(() => {
          btnCopyAI.textContent = "复制测速结果发给 AI 深查";
          btnCopyAI.classList.remove("copied");
        }, 2200);
        showToast("已复制测速结果与诊断指令，去粘贴给 AI 即可");
      } else if (fbEl && fbTa) {
        if (copyOkEl) copyOkEl.style.display = "none";
        fbTa.value = latestCopyPayload;
        fbEl.hidden = false;
        fbTa.focus({ preventScroll: true });
        fbTa.select();
        fbTa.setSelectionRange(0, latestCopyPayload.length);
        fbEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        showToast("请长按下方文本框全选复制发给 AI");
      }
    });

    // 6. Interruptible Draggable Apple Bottom Sheet (#cardModal)
    const cardModal = document.getElementById("cardModal");
    const sheetBackdrop = document.getElementById("sheetBackdrop");
    const appViewport = document.getElementById("appViewport");
    const cardSheet = (function createCardSheet() {
      let state = "closed"; // closed | opening | open | dragging | closing
      let reducedTimer = 0;
      let drag = null;
      const tracker = new VelocityTracker(90);
      const spring = new AppleSpring({ damping: 1.0, response: 0.34, precision: 0.4, velocityPrecision: 2 });

      function setDepth(p) {
        if (!appViewport) return;
        if (prefersReducedMotion() || p <= 0.001) {
          appViewport.style.transform = "";
          appViewport.style.transformOrigin = "";
          appViewport.style.borderRadius = "";
          appViewport.style.overflow = "";
          appViewport.style.willChange = "";
          return;
        }
        appViewport.style.willChange = "transform, border-radius";
        appViewport.style.transformOrigin = "50% " + Math.round(window.scrollY) + "px";
        appViewport.style.transform = "scale(" + (1 - p * 0.048).toFixed(4) + ")";
        appViewport.style.borderRadius = (p * 18).toFixed(1) + "px";
        appViewport.style.overflow = "clip";
      }
      function applyY(y) {
        const h = Math.max(280, cardModal.offsetHeight || 460);
        const p = clamp(1 - y / h, 0, 1);
        cardModal.style.transform = "translate3d(0, " + y.toFixed(2) + "px, 0)";
        if (sheetBackdrop) sheetBackdrop.style.opacity = p.toFixed(3);
        setDepth(p);
      }
      function setModalLock(locked) {
        const ov = locked ? "clip" : "";
        document.documentElement.style.overflow = ov;
        document.body.style.overflow = ov;
        const navEl = document.querySelector(".localnav");
        if (navEl && "inert" in navEl) {
          navEl.inert = locked;
        }
        if (appViewport && "inert" in appViewport) {
          appViewport.inert = locked;
        }
      }
      function finalizeClose() {
        state = "closed";
        cardModal.classList.remove("is-mounted", "is-reduced-open");
        cardModal.style.transform = "";
        if (sheetBackdrop) {
          sheetBackdrop.classList.remove("is-active");
          sheetBackdrop.style.opacity = "0";
        }
        setDepth(0);
        setModalLock(false);
        const triggerBtn = document.getElementById("btnSaveCard");
        if (triggerBtn && typeof triggerBtn.focus === "function") {
          try { triggerBtn.focus({ preventScroll: true }); } catch (_) {}
        }
      }
      function close(vel) {
        if (state === "closed") return;
        state = "closing";
        cardModal.setAttribute("aria-hidden", "true");
        clearTimeout(reducedTimer);
        if (prefersReducedMotion()) {
          spring.stop();
          cardModal.classList.remove("is-reduced-open");
          if (sheetBackdrop) sheetBackdrop.style.opacity = "0";
          setDepth(0);
          reducedTimer = setTimeout(() => { if (state === "closing") finalizeClose(); }, 190);
          return;
        }
        const h = Math.max(280, cardModal.offsetHeight || 460);
        const v = vel || 0;
        spring.setTarget(h, {
          velocity: v,
          damping: Math.abs(v) > 350 ? 0.82 : 1.0,
          response: 0.34,
          onUpdate: applyY,
          onComplete: () => { if (state === "closing") finalizeClose(); }
        });
      }
      function open() {
        clearTimeout(reducedTimer);
        setModalLock(true);
        cardModal.classList.add("is-mounted");
        cardModal.setAttribute("aria-hidden", "false");
        if (sheetBackdrop) sheetBackdrop.classList.add("is-active");
        const closeBtn = document.getElementById("btnCloseCard");
        if (closeBtn) { try { closeBtn.focus({ preventScroll: true }); } catch (_) {} }
        if (prefersReducedMotion()) {
          spring.jump(0);
          cardModal.style.transform = "";
          setDepth(0);
          state = "open";
          requestAnimationFrame(() => {
            if (state === "open") {
              cardModal.classList.add("is-reduced-open");
              if (sheetBackdrop) sheetBackdrop.style.opacity = "1";
            }
          });
          return;
        }
        cardModal.classList.remove("is-reduced-open");
        const h = Math.max(280, cardModal.offsetHeight || 460);
        if (state === "closed") { spring.jump(h); applyY(h); }
        state = "opening";
        spring.setTarget(0, {
          damping: 1.0,
          response: 0.34,
          onUpdate: applyY,
          onComplete: () => { if (state === "opening") { state = "open"; applyY(0); } }
        });
      }

      const sheetBody = cardModal.querySelector(".sheet-body");
      function beginDrag(e, startY) {
        spring.stop();
        clearTimeout(reducedTimer);
        state = "dragging";
        cardModal.setAttribute("aria-hidden", "false");
        tracker.reset(startY);
        drag = { pointerId: e.pointerId, startPointerY: e.clientY, startY: startY, pending: false };
        try { cardModal.setPointerCapture(e.pointerId); } catch (_) {}
      }

      cardModal.addEventListener("pointerdown", (e) => {
        if (prefersReducedMotion()) return;
        if (e.button !== 0 && e.pointerType === "mouse") return;
        if (e.target.closest("#btnCloseCard")) return;
        if (state === "closing" || state === "opening") {
          e.preventDefault();
          beginDrag(e, spring.value);
          return;
        }
        if (state !== "open") return;
        if (e.target.closest("[data-sheet-drag]")) {
          if (e.target.closest("button")) return;
          beginDrag(e, spring.value);
          return;
        }
        if (sheetBody && sheetBody.contains(e.target) && sheetBody.scrollTop <= 0 && !e.target.closest("a, button")) {
          drag = { pointerId: e.pointerId, startPointerY: e.clientY, startY: spring.value, pending: true };
        }
      }, { capture: true });

      cardModal.addEventListener("pointermove", (e) => {
        if (!drag || drag.pointerId !== e.pointerId) return;
        if (drag.pending) {
          const dy = e.clientY - drag.startPointerY;
          if (dy < -6) { drag = null; return; }
          if (dy > 6 && (!sheetBody || sheetBody.scrollTop <= 0)) {
            drag.pending = false;
            spring.stop();
            state = "dragging";
            drag.startPointerY = e.clientY;
            drag.startY = spring.value;
            tracker.reset(drag.startY);
            try { cardModal.setPointerCapture(e.pointerId); } catch (_) {}
          } else { return; }
        }
        const h = Math.max(280, cardModal.offsetHeight || 460);
        const rawY = drag.startY + (e.clientY - drag.startPointerY);
        const y = rawY < 0 ? rubberband(rawY, h, 0.55) : rawY;
        tracker.add(y);
        spring.value = y;
        applyY(y);
      });

      function endDrag(e) {
        if (!drag || drag.pointerId !== e.pointerId) return;
        const wasPending = drag.pending;
        drag = null;
        if (wasPending || state !== "dragging") return;
        const h = Math.max(280, cardModal.offsetHeight || 460);
        const vy = tracker.getVelocity();
        const curY = spring.value;
        const projY = curY + project(vy, 0.992);
        if (projY > h * 0.42 || (curY > h * 0.55 && vy >= -120)) {
          close(vy);
        } else {
          state = "opening";
          spring.setTarget(0, {
            velocity: vy,
            damping: Math.abs(vy) > 350 ? 0.82 : 1.0,
            response: 0.34,
            onUpdate: applyY,
            onComplete: () => { if (state === "opening") { state = "open"; applyY(0); } }
          });
        }
      }
      cardModal.addEventListener("pointerup", endDrag);
      cardModal.addEventListener("pointercancel", endDrag);
      if (sheetBackdrop) sheetBackdrop.addEventListener("click", () => close(0));
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state !== "closed") close(0); });
      return { open: open, close: () => close(0) };
    })();

    const btnShareCard = document.getElementById("btnShareCard");
    if (btnShareCard && typeof navigator.share === "function") {
      btnShareCard.addEventListener("click", async () => {
        if (!latestShareCanvas) return;
        try {
          const blob = await new Promise((resolve) => latestShareCanvas.toBlob(resolve, "image/png"));
          if (!blob) return;
          const file = new File([blob], "WiFidoctor-成绩单.png", { type: "image/png" });
          if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: "WiFidoctor 家庭网络体检成绩单" });
          } else {
            const shareUrl = location.protocol === "https:" && location.hostname.endsWith(".dayai.vip") ? location.origin + "/" : "https://speedtest.dayai.vip/";
            await navigator.share({ title: "WiFidoctor 家庭网络体检成绩单", url: shareUrl });
          }
        } catch (err) {
          if (err && err.name !== "AbortError") showToast("系统分享不可用，可直接长按图片保存");
        }
      });
    }

    document.getElementById("btnSaveCard").addEventListener("click", () => {
      const rendered = renderShareCard();
      if (!rendered) return;
      latestShareCanvas = rendered.canvas;
      document.getElementById("cardPreviewImg").src = rendered.dataUrl;
      document.getElementById("cardDownloadLink").href = rendered.dataUrl;
      if (btnShareCard) {
        btnShareCard.hidden = typeof navigator.share !== "function";
      }
      cardSheet.open();
    });
    document.getElementById("btnCloseCard").addEventListener("click", () => cardSheet.close());

    document.getElementById("btnAnotherRoom").addEventListener("click", () => {
      document.getElementById("roomPills").scrollIntoView({ behavior: "smooth", block: "center" });
      gaugeSub.textContent = "请在上方切换新的房间标签（如客厅 / 卧室），然后点「再测一次」";
    });

    // 7. Interactive 3-Segment Ping Explorer
    const segButtons = document.querySelectorAll(".seg-btn");
    const segThreshold = document.getElementById("seg-threshold");
    const segCulprit = document.getElementById("seg-culprit");
    const segFix = document.getElementById("seg-fix");
    const segData = {
      s1: {
        threshold: "有线 < 1 ms（抖动 < 0.3 ms）；近处 5G Wi-Fi 1–3 ms",
        culprit: "设备连到了 2.4G、苹果设备隔墙粘连在远处路由器，或用了 4 芯百兆扁平网线。",
        fix: "台式机/NAS 用 ¥15 六类 8 芯圆线直连身边节点；拆掉双频 Mesh 粘连改独立 SSID。",
      },
      s2: {
        threshold: "有线 < 1 ms；穿墙无线中继 1–5 ms（抖动 < 2 ms）",
        culprit: "双频 Mesh 无线回程半双工抢信道，或 160MHz 频宽遭遇雷达退避/邻居家干扰。",
        fix: "穿墙回程改用 80MHz 干净信道（如 36 信道）；追求极致稳可上 ¥150 隐形光纤有线回程。",
      },
      s3: {
        threshold: "10–35 ms 稳定不飙高；测速时延迟不暴涨（无 Bufferbloat）",
        culprit: "某设备偷跑占满 30–50M 家宽上行、代理把国内/局域网绕去国外，或运营商晚高峰波动。",
        fix: "路由器里排查上行占用大户；Clash/Surge 加局域网与网盘 DIRECT；排除内网后再联系运营商。",
      },
    };
    segButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        segButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const info = segData[btn.dataset.seg];
        if (!info) return;
        segThreshold.textContent = info.threshold;
        segCulprit.textContent = info.culprit;
        segFix.textContent = info.fix;
      });
    });

    // 8. Tabs (with Spring Indicator) & Copy buttons
    const tabBtns = document.querySelectorAll(".tab-btn");
    const tabPanels = document.querySelectorAll(".tab-panel");
    const tabSeg = attachSegmentedIndicator(document.getElementById("aiTabs"), ".tab-btn.active");
    const simSeg = attachSegmentedIndicator(document.getElementById("simSwitch"), ".chip-btn.active");
    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle("active", b === btn));
        tabPanels.forEach((p) => p.classList.toggle("active", p.id === target));
        tabSeg.sync(false);
        if (target === "tab-mac") requestAnimationFrame(() => simSeg.sync(true));
      });
    });

    document.querySelectorAll(".copy-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const el = document.getElementById(btn.dataset.copyTarget);
        if (!el) return;
        const text = el.textContent.trim();
        const ok = await copyTextReliable(text);
        if (ok) {
          const orig = btn.textContent;
          btn.textContent = "已复制 ✓";
          btn.classList.add("copied");
          showToast("已复制命令到剪贴板");
          setTimeout(() => {
            btn.textContent = orig;
            btn.classList.remove("copied");
          }, 1800);
        } else {
          const range = document.createRange();
          range.selectNodeContents(el);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          showToast("已选中命令，请长按拷贝");
        }
      });
    });

    // 9. Mac Terminal preview inside tab (with Spring Pill)
    const simBefore = document.getElementById("simBefore");
    const simAfter = document.getElementById("simAfter");
    const simLines = document.getElementById("simLines");
    const simData = {
      before: [
        "<span class='tag-dim'>~ % bash ./skills/home-network-troubleshooter/scripts/diagnose_mac.sh</span>",
        "<span class='tag-warn'>=== 10. 自动体检结论与下一步建议 ===</span>",
        "<span class='tag-red'>- 物理层（网线/网卡）：🔴 红灯：检测到百兆协商 (100baseTX)，上限 ~94 Mbps</span>",
        "<span class='tag-ok'>- 局域网网关：🟢 绿灯：到主路由稳定 (均值 1.2ms)</span>",
        "<span class='tag-ok'>【建议下一步】换 8 芯六类线或插光猫千兆口，也可装 WiFidoctor Skill 深查</span>",
      ],
      after: [
        "<span class='tag-dim'>~ % bash ./skills/home-network-troubleshooter/scripts/diagnose_mac.sh</span>",
        "<span class='tag-ok'>- 物理层（网线/网卡）：🟢 绿灯：物理链路握手正常 (1000baseT)</span>",
        "<span class='tag-ok'>- 局域网网关：🟢 绿灯：到主路由稳定 (均值 0.8ms, 抖动 0.2ms)</span>",
        "<span class='tag-ok'>- 公网出口与代理：🟢 绿灯：公网出口连通稳定 (11.4ms)</span>",
        "<span class='tag-ok'>【白话诊断】三段全绿，未见降速或丢包，可直接在卡顿房间测速对比。</span>",
      ],
    };
    function showSim(mode, immediate) {
      simBefore.classList.toggle("active", mode === "before");
      simAfter.classList.toggle("active", mode === "after");
      simLines.innerHTML = simData[mode].map((l) => "<div>" + l + "</div>").join("");
      simSeg.sync(Boolean(immediate));
    }
    simBefore.addEventListener("click", () => showSim("before", false));
    simAfter.addEventListener("click", () => showSim("after", false));
    showSim("before", true);

    // 10. Spring FAQ disclosure
    document.querySelectorAll(".faq-item").forEach((det) => {
      const sum = det.querySelector("summary");
      const wrap = det.querySelector(".faq-body-wrap");
      const inner = det.querySelector(".faq-body");
      if (!sum || !wrap || !inner) return;
      const spring = new AppleSpring({ value: det.open ? 1 : 0, damping: 1.0, response: 0.34, precision: 0.5, velocityPrecision: 3 });
      if (det.open) {
        wrap.style.height = "auto";
        wrap.style.opacity = "1";
      } else {
        wrap.style.height = "0px";
        wrap.style.opacity = "0";
      }
      sum.addEventListener("click", (e) => {
        e.preventDefault();
        const willOpen = !det.open;
        if (prefersReducedMotion()) {
          spring.stop();
          det.open = willOpen;
          wrap.style.height = willOpen ? "auto" : "0px";
          wrap.style.opacity = willOpen ? "1" : "0";
          return;
        }
        if (willOpen) {
          det.open = true;
          const targetH = Math.max(1, inner.scrollHeight);
          const startH = wrap.offsetHeight || 0;
          if (!spring.running) spring.jump(startH);
          spring.setTarget(targetH, {
            damping: 1.0,
            response: 0.34,
            onUpdate: (h) => {
              const clamped = Math.max(0, h);
              wrap.style.height = clamped.toFixed(1) + "px";
              wrap.style.opacity = Math.min(1, clamped / targetH).toFixed(3);
            },
            onComplete: () => { if (det.open) { wrap.style.height = "auto"; wrap.style.opacity = "1"; } }
          });
        } else {
          const startH = wrap.offsetHeight || inner.scrollHeight || 1;
          const denom = Math.max(startH, 1);
          if (!spring.running) spring.jump(startH);
          spring.setTarget(0, {
            damping: 1.0,
            response: 0.3,
            onUpdate: (h) => {
              const clamped = Math.max(0, h);
              wrap.style.height = clamped.toFixed(1) + "px";
              wrap.style.opacity = Math.min(1, clamped / denom).toFixed(3);
            },
            onComplete: () => {
              wrap.style.height = "0px";
              wrap.style.opacity = "0";
              det.open = false;
            }
          });
        }
      });
    });

    docEl.classList.add("ready");
  })();
  </script>
</body>
</html>
`;
