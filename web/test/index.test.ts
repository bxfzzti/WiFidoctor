import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { handleRequest, maskIp } from "../src/index.ts";
import {
  calcGrade,
  calcScore,
  evaluateScenes,
  interpret,
  parsePlanMbps,
  type SpeedMetrics,
} from "../src/logic.ts";

function makeMetrics(overrides: Partial<SpeedMetrics> = {}): SpeedMetrics {
  return {
    room: "客厅",
    down: 360,
    singleDown: 280,
    singleRatio: 78,
    up: 42,
    idleAvg: 14,
    idleJitter: 2,
    loadedAvg: 24,
    loadedMax: 32,
    dlLoadedDelta: 10,
    ulLoadedDelta: 12,
    worstLoadDelta: 12,
    loadedDelta: 10,
    loadedTimedOut: false,
    dlLoadedCount: 10,
    ulLoadedCount: 8,
    lossPct: 0,
    ...overrides,
  };
}

describe("maskIp", () => {
  it("masks trailing IPv4 octet", () => {
    expect(maskIp("120.239.18.42")).toBe("120.239.18.xxx");
  });

  it("masks trailing IPv6 segments", () => {
    expect(maskIp("2409:8a28:ed0:bfa0:1111:2222:3333:4444")).toBe("2409:8a28:ed0:bfa0:xxxx:xxxx");
  });

  it("handles missing ip", () => {
    expect(maskIp(null)).toBe("unknown");
  });
});

describe("WiFidoctor pure diagnostic logic (src/logic.ts)", () => {
  it("parses broadband plan strings cleanly", () => {
    expect(parsePlanMbps("不确定")).toBe(0);
    expect(parsePlanMbps(null)).toBe(0);
    expect(parsePlanMbps("1000M")).toBe(1000);
    expect(parsePlanMbps("300M")).toBe(300);
  });

  it("scores offline / 100% packet loss as 0, blocked, and all 4 scenes bad", () => {
    const offline = makeMetrics({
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
      lossPct: 100,
    });
    expect(calcScore(offline, 1000)).toBe(0);
    expect(calcScore(offline, 0)).toBe(0);
    const verdict = interpret(offline, { isMobile: true, currentPlan: "不确定" });
    expect(verdict.tag).toBe("blocked");
    const scenes = evaluateScenes(offline);
    expect(scenes).toHaveLength(4);
    expect(scenes.every((s) => s.level === "bad" && s.text === "易卡")).toBe(true);
  });

  it("marks empty loaded pings (loadedTimedOut) as Bufferbloat F and bloat verdict, never A+", () => {
    const grade = calcGrade(0, true);
    expect(grade.letter).toBe("F");
    expect(grade.level).toBe("bad");
    expect(grade.timedOut).toBe(true);

    const m = makeMetrics({
      dlLoadedDelta: 0,
      ulLoadedDelta: 0,
      worstLoadDelta: 0,
      loadedTimedOut: true,
    });
    expect(calcScore(m, 0)).toBeLessThanOrEqual(72);
    const verdict = interpret(m, { isMobile: false, currentPlan: "不确定" });
    expect(verdict.tag).toBe("bloat");
    expect(verdict.head).toContain("超时");
    const scenes = evaluateScenes(m);
    const gaming = scenes.find((s) => s.name === "手游");
    const meeting = scenes.find((s) => s.name === "会议");
    expect(gaming?.level).toBe("bad");
    expect(meeting?.level).toBe("bad");
  });

  it("marks gaming scene as bad when idle latency is 280ms", () => {
    const m = makeMetrics({ down: 120, up: 35, idleAvg: 280, idleJitter: 4, worstLoadDelta: 10 });
    const scenes = evaluateScenes(m);
    const gaming = scenes.find((s) => s.name === "手游");
    expect(gaming?.level).toBe("bad");
    expect(gaming?.text).toBe("易卡");
  });

  it("separates upload_failed (0 Mbps) and upload_low (< 6 Mbps) from ok and bloat", () => {
    const upZero = makeMetrics({ down: 320, up: 0, worstLoadDelta: 8 });
    expect(interpret(upZero, { isMobile: false, currentPlan: "不确定" }).tag).toBe("upload_failed");

    const upLow = makeMetrics({ down: 320, up: 4.5, worstLoadDelta: 5, dlLoadedDelta: 5, ulLoadedDelta: 4 });
    const lowVerdict = interpret(upLow, { isMobile: false, currentPlan: "不确定" });
    expect(lowVerdict.tag).toBe("upload_low");
    expect(lowVerdict.head).not.toContain("Bufferbloat");
  });

  it("aligns Waveform official Bufferbloat grades (B <=60ms, C <=200ms) with severe bloat verdict", () => {
    expect(calcGrade(52.8, false).letter).toBe("B");
    expect(calcGrade(65, false).letter).toBe("C");
    expect(calcGrade(250, false).letter).toBe("D");
    const m = makeMetrics({ worstLoadDelta: 95, ulLoadedDelta: 95, dlLoadedDelta: 15 });
    expect(interpret(m, { isMobile: true, currentPlan: "不确定" }).tag).toBe("bloat");
  });

  it("triggers cap100 only on desktop for 86-102 Mbps and not on mobile", () => {
    const desk100 = makeMetrics({ down: 100.2, singleDown: 95, singleRatio: 95 });
    expect(interpret(desk100, { isMobile: false, currentPlan: "不确定" }).tag).toBe("cap100");
    expect(interpret(desk100, { isMobile: false, currentPlan: "100M" }).tag).toBe("ok");

    const mob92 = makeMetrics({ down: 92, singleDown: 80, singleRatio: 87 });
    expect(interpret(mob92, { isMobile: true, currentPlan: "不确定" }).tag).not.toBe("cap100");
  });

  it("reports proxy exits honestly without claiming automatic bypass", () => {
    const m = makeMetrics({ down: 380, up: 45 });
    const v = interpret(m, {
      isMobile: false,
      currentPlan: "不确定",
      metaInfo: { country: "US", asOrganization: "Cloudflare, Inc." },
    });
    expect(v.tag).toBe("ok");
    expect(v.desc).not.toContain("已自动绕开测量");
    expect(v.desc).toContain("受系统分流规则影响");
  });

  it("flags true single-stream collapse (<100 Mbps & <35%) without false-flagging fast 240M single streams", () => {
    const collapsed = makeMetrics({ down: 480, singleDown: 70, singleRatio: 15, up: 45 });
    expect(interpret(collapsed, { isMobile: false, currentPlan: "不确定" }).tag).toBe("single_drop");

    const fastGigabit = makeMetrics({ down: 743, singleDown: 242, singleRatio: 33, up: 51 });
    expect(interpret(fastGigabit, { isMobile: true, currentPlan: "不确定" }).tag).toBe("ok");
  });
});

describe("WiFidoctor Speedtest Worker routes", () => {
  it("serves WiFidoctor HTML with honest copy, security headers, verified CDNs, and valid Windows paths", async () => {
    const res = await handleRequest(new Request("https://speedtest.dayai.vip/"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Permissions-Policy")).toContain("camera=()");
    expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'self'");

    const html = await res.text();
    expect(html).toContain("WiFidoctor");
    expect(html).toContain("https://github.com/bxfzzti/WiFidoctor");
    expect(html).toContain("几秒测清真实带宽");
    expect(html).toContain("中科大对照");
    expect(html).toContain("/apple-touch-icon.png");
    expect(html).toContain('property="og:image"');
    expect(html).toContain("https://dayai.vip/");
    expect(html).toContain("cdn.npmmirror.com");
    expect(html).toContain("s4.zstatic.net");
    expect(html).toContain("mbd.baidu.com");
    expect(html).toContain("git clone https://github.com/bxfzzti/WiFidoctor.git");
    expect(html).toContain("$env:TEMP\\wifidoctor_install.ps1");
    expect(html).toContain("$env:TEMP\\diagnose_win.ps1");
    expect(html).toContain("https://github.com/bxfzzti/WiFidoctor/tree/main/web");
    expect(html).toContain("https://github.com/bxfzzti/WiFidoctor/blob/main/SECURITY.md");
    expect(html).toContain("无状态 Cloudflare Worker");
    expect(html).toContain("帮我优化一下网速");
    expect(html).toContain("test.ustc.edu.cn");

    expect(html).not.toContain("3 秒出真相");
    expect(html).not.toContain("已自动绕开测量");
    expect(html).not.toContain("lf3-cdn-tos.bytecdntp.com/");
    expect(html).not.toContain("vcs.zijieapi.com");
    expect(html).not.toContain("NetDoctor");
    expect(html).not.toContain("home-network-troubleshooter-skill");
    expect(html).not.toContain("topo-grid");
    expect(html).not.toContain("net.dayai.vip");
  });

  it("includes Apple Fluid UI, progressive disclosure, live wave, modal clip lock, share API, and valid script syntax", async () => {
    const res = await handleRequest(new Request("https://speedtest.dayai.vip/"));
    const html = await res.text();
    for (const token of [
      "AppleSpring",
      "VelocityTracker",
      "rubberband",
      "attachSegmentedIndicator",
      "appViewport",
      "stickySpeedBar",
      "roomPillTrack",
      "speedWaveSvg",
      "renderChronoWave",
      "moreDetails",
      "modePills",
      "btnShareCard",
      "sheetBackdrop",
      "apple-sheet",
      "prefers-reduced-motion",
      "prefers-reduced-transparency",
      "prefers-contrast",
      "copyTextReliable",
      "copyFallback",
      "showToast",
      "calcGrade",
      "calcScore",
      "evaluateScenes",
      "interpret",
      "loadedTimedOut",
    ]) {
      expect(html).toContain(token);
    }
    expect(html).toMatch(/touch-action:\s*manipulation/);
    expect(html).toMatch(/overflow\s*=\s*"clip"/);
    expect(html).not.toMatch(/body\.style\.overflow\s*=\s*[^;]*hidden/);
    expect(html).not.toContain("window.prompt(");
    expect(html).not.toContain("/*__WIFIDOCTOR_LOGIC__*/");

    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    expect(scripts.length).toBeGreaterThanOrEqual(2);
    for (const code of scripts) {
      expect(() => new Function(code)).not.toThrow();
    }
  });

  it("supports Cache-Control s-maxage, weak ETag, 304 Not Modified, HEAD /, and HEAD /api/meta", async () => {
    const first = await handleRequest(new Request("https://speedtest.dayai.vip/"));
    expect(first.status).toBe(200);
    expect(first.headers.get("Cache-Control")).toContain("public, max-age=60, s-maxage=60");
    const etag = first.headers.get("ETag");
    expect(etag).toMatch(/^W\/"wfd-[0-9a-f]+"$/);
    const html = await first.text();
    expect(Buffer.byteLength(html)).toBeLessThan(140000);

    const notMod = await handleRequest(
      new Request("https://speedtest.dayai.vip/", {
        headers: { "If-None-Match": etag! },
      }),
    );
    expect(notMod.status).toBe(304);
    expect(await notMod.text()).toBe("");

    const headRoot = await handleRequest(new Request("https://speedtest.dayai.vip/", { method: "HEAD" }));
    expect(headRoot.status).toBe(200);
    expect(await headRoot.text()).toBe("");

    const metaGet = await handleRequest(new Request("https://speedtest.dayai.vip/api/meta"));
    expect(metaGet.status).toBe(200);
    expect(metaGet.headers.get("Cache-Control")).toContain("no-store");

    const metaHead = await handleRequest(new Request("https://speedtest.dayai.vip/api/meta", { method: "HEAD" }));
    expect(metaHead.status).toBe(200);
    expect(metaHead.headers.get("Cache-Control")).toContain("no-store");
    expect(await metaHead.text()).toBe("");
  });

  it("serves real PNG /apple-touch-icon.png and SVG /icon.svg", async () => {
    const svgRes = await handleRequest(new Request("https://speedtest.dayai.vip/icon.svg"));
    expect(svgRes.status).toBe(200);
    expect(svgRes.headers.get("Content-Type")).toContain("image/svg+xml");
    expect(await svgRes.text()).toContain("<svg");

    const pngRes = await handleRequest(new Request("https://speedtest.dayai.vip/apple-touch-icon.png"));
    expect(pngRes.status).toBe(200);
    expect(pngRes.headers.get("Content-Type")).toBe("image/png");
    const bytes = new Uint8Array(await pngRes.arrayBuffer());
    expect(bytes.length).toBeGreaterThan(500);
    expect(Array.from(bytes.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    const pngHead = await handleRequest(
      new Request("https://speedtest.dayai.vip/apple-touch-icon.png", { method: "HEAD" }),
    );
    expect(pngHead.status).toBe(200);
    expect(await pngHead.text()).toBe("");
  });

  it("serves hardened /mac.sh, /win.ps1, /install.sh, and /install.ps1 with byte parity to repo scripts", async () => {
    const macBody = await (await handleRequest(new Request("https://speedtest.dayai.vip/mac.sh"))).text();
    expect(macBody).toContain("WiFidoctor");
    expect(macBody).toContain("自动体检结论与下一步建议");
    for (const tok of [
      "scutil --dns",
      "2400:3200::1",
      "netstat -ibn",
      "1464",
      "traceroute",
      "awdl0",
      "Enterprise",
      "119.29.29.29",
      "1.1.1.1",
      "--watch",
      "P95",
      "systemextensionsctl",
      "DFS",
      "Ierrs",
      "--lan",
      "arp -an",
      "随机MAC",
      "ISP_10_OR_DOUBLE_NAT",
      "FINDINGS+=(",
      "wd-",
      "run_ping6_bounded",
    ]) {
      expect(macBody).toContain(tok);
    }
    expect(macBody).not.toContain("perl -e");

    const winBody = await (await handleRequest(new Request("https://speedtest.dayai.vip/win.ps1"))).text();
    expect(winBody).toContain("WiFidoctor");
    expect(winBody).toContain("https://github.com/bxfzzti/WiFidoctor");
    for (const tok of [
      "Resolve-DnsName",
      "2400:3200::1",
      "Get-NetAdapterStatistics",
      "1464",
      "tracert",
      "Enterprise",
      "119.29.29.29",
      "1.1.1.1",
      "-Watch",
      "autotuninglevel",
      "InboundPacketErrors",
      "Killer",
      "-Lan",
      "Get-NetNeighbor",
      "随机MAC",
      "AutoConfigURL",
      "ISP_10_OR_DOUBLE_NAT",
      "SendPingAsync",
    ]) {
      expect(winBody).toContain(tok);
    }
    expect(winBody).not.toContain("`netsh");

    const instShBody = await (await handleRequest(new Request("https://speedtest.dayai.vip/install.sh"))).text();
    expect(instShBody).toContain("archive/refs/heads/main.tar.gz");
    expect(instShBody).toContain("--target");
    expect(instShBody).toContain("WiFidoctor Skill");
    expect(instShBody).toContain("安装完成");

    const instPs1Body = await (await handleRequest(new Request("https://speedtest.dayai.vip/install.ps1"))).text();
    expect(instPs1Body).toContain("https://github.com/bxfzzti/WiFidoctor/archive/refs/heads/main.zip");
    expect(instPs1Body).toContain("WiFidoctor Skill");
    expect(instPs1Body).toContain("安装完成");

    const instPs1Head = await handleRequest(
      new Request("https://speedtest.dayai.vip/install.ps1", { method: "HEAD" }),
    );
    expect(instPs1Head.status).toBe(200);
    expect(await instPs1Head.text()).toBe("");

    // Byte-for-byte parity check (including UTF-8 BOM on .ps1) when run inside or alongside the WiFidoctor repo
    const candidates = [
      resolve(process.cwd(), ".."),
      "/Users/xxqq/.gemini/antigravity/scratch/home-network-troubleshooter-skill",
    ];
    const repoRoot = candidates.find((d) =>
      existsSync(resolve(d, "skills/home-network-troubleshooter/scripts/diagnose_mac.sh")),
    );
    if (repoRoot) {
      const checks: Array<[string, string, boolean]> = [
        ["/mac.sh", "skills/home-network-troubleshooter/scripts/diagnose_mac.sh", false],
        ["/win.ps1", "skills/home-network-troubleshooter/scripts/diagnose_win.ps1", true],
        ["/install.sh", "scripts/install.sh", false],
        ["/install.ps1", "scripts/install.ps1", true],
      ];
      for (const [route, relPath, expectBom] of checks) {
        const res = await handleRequest(new Request(`https://speedtest.dayai.vip${route}`));
        const wireBytes = new Uint8Array(await res.arrayBuffer());
        const diskBytes = new Uint8Array(readFileSync(resolve(repoRoot, relPath)));
        if (expectBom) {
          expect(Array.from(wireBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
        }
        expect(Buffer.compare(wireBytes, diskBytes)).toBe(0);
      }
    }
  });

  it("returns masked meta info on GET /api/meta", async () => {
    const req = new Request("https://speedtest.dayai.vip/api/meta", {
      headers: { "CF-Connecting-IP": "114.88.12.99" },
    });
    const res = await handleRequest(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ipMasked: string; colo: string };
    expect(body.ipMasked).toBe("114.88.12.xxx");
  });

  it("serves robots.txt, sitemap.xml, /og.jpg, /ads.txt, /privacy, and /about", async () => {
    const robots = await handleRequest(new Request("https://speedtest.dayai.vip/robots.txt"));
    expect(robots.status).toBe(200);
    expect(await robots.text()).toContain("Sitemap: https://speedtest.dayai.vip/sitemap.xml");

    const sitemap = await handleRequest(new Request("https://speedtest.dayai.vip/sitemap.xml"));
    expect(sitemap.status).toBe(200);
    const smText = await sitemap.text();
    expect(smText).toContain("https://speedtest.dayai.vip/");
    expect(smText).toContain("https://speedtest.dayai.vip/privacy");
    expect(smText).toContain("https://speedtest.dayai.vip/about");

    const og = await handleRequest(new Request("https://speedtest.dayai.vip/og.jpg"));
    expect(og.status).toBe(200);
    expect(og.headers.get("Content-Type")).toBe("image/jpeg");

    const ads = await handleRequest(new Request("https://speedtest.dayai.vip/ads.txt"));
    expect(ads.status).toBe(200);
    expect(ads.headers.get("Content-Type")).toContain("text/plain");
    expect(await ads.text()).toBe("google.com, pub-1083831011008855, DIRECT, f08c47fec0942fa0\n");

    const rootRes = await handleRequest(new Request("https://speedtest.dayai.vip/"));
    expect(await rootRes.text()).toContain('name="google-adsense-account" content="ca-pub-1083831011008855"');

    const privacy = await handleRequest(new Request("https://speedtest.dayai.vip/privacy"));
    expect(privacy.status).toBe(200);
    const privHtml = await privacy.text();
    expect(privHtml).toContain("adssettings.google.com");
    expect(privHtml).toContain("Google AdSense");

    const about = await handleRequest(new Request("https://speedtest.dayai.vip/about"));
    expect(about.status).toBe(200);
    expect(await about.text()).toContain("bxfzzti");
  });

  it("stays on short alias hostnames without redirect while emitting canonical Link header", async () => {
    for (const host of [
      "wifi.dayai.vip",
      "net.dayai.vip",
      "speed.dayai.vip",
      "ping.dayai.vip",
      "clash.dayai.vip",
      "test.dayai.vip",
    ]) {
      const res = await handleRequest(new Request(`https://${host}/`));
      expect(res.status).toBe(200);
      expect(res.headers.get("Link")).toBe('<https://speedtest.dayai.vip/>; rel="canonical"');
      const html = await res.text();
      expect(html).toContain('<link rel="canonical" href="https://speedtest.dayai.vip/"');
    }

    const canonRes = await handleRequest(new Request("https://speedtest.dayai.vip/"));
    expect(canonRes.status).toBe(200);
    expect(canonRes.headers.get("Link")).toBeNull();

    const aliasPrivacy = await handleRequest(new Request("https://wifi.dayai.vip/privacy"));
    expect(aliasPrivacy.status).toBe(200);
    expect(aliasPrivacy.headers.get("Link")).toBe('<https://speedtest.dayai.vip/privacy>; rel="canonical"');

    const aliasAds = await handleRequest(new Request("https://wifi.dayai.vip/ads.txt"));
    expect(aliasAds.status).toBe(200);
    expect(await aliasAds.text()).toBe("google.com, pub-1083831011008855, DIRECT, f08c47fec0942fa0\n");
  });

  it("returns 404 for unknown routes", async () => {
    const res = await handleRequest(new Request("https://speedtest.dayai.vip/nope"));
    expect(res.status).toBe(404);
  });
});
