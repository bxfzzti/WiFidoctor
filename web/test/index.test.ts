import { describe, expect, it } from "vitest";
import { handleRequest, maskIp } from "../src/index.ts";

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

describe("WiFidoctor Speedtest Worker routes", () => {
  it("serves WiFidoctor-branded HTML with 3s speedtest and cross-platform installers", async () => {
    const res = await handleRequest(new Request("https://speedtest.dayai.vip/"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("WiFidoctor");
    expect(html).toContain("https://github.com/bxfzzti/WiFidoctor");
    expect(html).toContain("3 秒出真相");
    expect(html).toContain("git clone https://github.com/bxfzzti/WiFidoctor.git");
    expect(html).toContain("raw.githubusercontent.com/bxfzzti/WiFidoctor/main/scripts/install.sh");
    expect(html).toContain("raw.githubusercontent.com/bxfzzti/WiFidoctor/main/scripts/install.ps1");
    expect(html).toContain("https://github.com/bxfzzti/WiFidoctor/tree/main/web");
    expect(html).toContain("https://github.com/bxfzzti/WiFidoctor/blob/main/SECURITY.md");
    expect(html).toContain("无状态 Cloudflare Worker");
    expect(html).toContain("帮我优化一下网速");
    expect(html).not.toContain("NetDoctor");
    expect(html).not.toContain("home-network-troubleshooter-skill");
    expect(html).not.toContain("topo-grid");
    expect(html).toContain("test.ustc.edu.cn");
    expect(html).not.toContain("net.dayai.vip");
  });

  it("includes Apple Fluid UI physics, scrubbable wave chart, sticky speed bar, bottom sheet, and a11y media queries with valid script syntax", async () => {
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
      "sheetBackdrop",
      "apple-sheet",
      "prefers-reduced-motion",
      "prefers-reduced-transparency",
      "prefers-contrast",
      "copyTextReliable",
      "copyFallback",
      "showToast",
    ]) {
      expect(html).toContain(token);
    }
    expect(html).toMatch(/touch-action:\s*manipulation/);
    expect(html).toMatch(/\.btn-ai,\s*\.btn-sub\s*\{\s*flex:\s*(?:0 0 auto|none)/);
    expect(html).not.toContain("window.prompt(");

    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    expect(scripts.length).toBeGreaterThanOrEqual(2);
    for (const code of scripts) {
      expect(() => new Function(code)).not.toThrow();
    }
  });

  it("includes optional broadband plan, pain-point tags, single-thread check, and adaptive AI fallback prompt", async () => {
    const res = await handleRequest(new Request("https://speedtest.dayai.vip/"));
    const html = await res.text();
    for (const token of [
      "planPills",
      "painPills",
      "100M",
      "200M",
      "300M",
      "500M",
      "1000M",
      "不确定",
      "例行体检",
      "速度跑不满",
      "游戏跳 Ping",
      "视频卡顿",
      "偶发断流",
      "纯只读、不改配置、不断网",
      "--quick",
      "仅在无终端权限",
      "宽带套餐与痛点",
      "mSingleSub",
      "singleLeader",
      "getUpBlob",
      "单线程",
      "占多线",
      "mLoadSub",
      "scoreTag",
      "gradeTag",
      "btnSaveCard",
      "renderShareCard",
      "renderVerdict",
      "calcGrade",
      "calcScore",
      "ulLoadedDelta",
      "套餐未跑满",
    ]) {
      expect(html).toContain(token);
    }
  });

  it("supports Cache-Control, ETag, 304 Not Modified, and keeps /api/meta no-store", async () => {
    const first = await handleRequest(new Request("https://speedtest.dayai.vip/"));
    expect(first.status).toBe(200);
    expect(first.headers.get("Cache-Control")).toContain("public, max-age=300");
    const etag = first.headers.get("ETag");
    expect(etag).toBeTruthy();
    const html = await first.text();
    expect(Buffer.byteLength(html)).toBeLessThan(120000);

    const notMod = await handleRequest(
      new Request("https://speedtest.dayai.vip/", {
        headers: { "If-None-Match": etag! },
      }),
    );
    expect(notMod.status).toBe(304);
    expect(await notMod.text()).toBe("");

    const meta = await handleRequest(new Request("https://speedtest.dayai.vip/api/meta"));
    expect(meta.headers.get("Cache-Control")).toContain("no-store");
  });

  it("supports HEAD / with 200 status and empty body", async () => {
    const res = await handleRequest(new Request("https://speedtest.dayai.vip/", { method: "HEAD" }));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("");
  });

  it("serves /mac.sh, /win.ps1, /install.sh, and /install.ps1 with WiFidoctor branding", async () => {
    const macGet = await handleRequest(new Request("https://speedtest.dayai.vip/mac.sh"));
    expect(macGet.status).toBe(200);
    const macBody = await macGet.text();
    expect(macBody).toContain("WiFidoctor");
    expect(macBody).toContain("自动体检结论与下一步建议");
    for (const tok of ["scutil --dns", "2400:3200::1", "netstat -ibn", "1464", "traceroute", "awdl0", "Enterprise", "119.29.29.29", "1.1.1.1", "--watch", "P95", "systemextensionsctl", "DFS", "Ierrs", "--lan", "arp -an", "随机MAC", "Other Local Wi-Fi Networks", "223.5.5.5 直连受限", "run_ping6_bounded"]) {
      expect(macBody).toContain(tok);
    }
    expect(macBody).not.toContain("perl -e");

    const winGet = await handleRequest(new Request("https://speedtest.dayai.vip/win.ps1"));
    expect(winGet.status).toBe(200);
    const winBody = await winGet.text();
    expect(winBody).toContain("WiFidoctor");
    expect(winBody).toContain("https://github.com/bxfzzti/WiFidoctor");
    for (const tok of ["Resolve-DnsName", "2400:3200::1", "Get-NetAdapterStatistics", "1464", "tracert", "Enterprise", "119.29.29.29", "1.1.1.1", "-Watch", "autotuninglevel", "InboundPacketErrors", "Killer", "-Lan", "Get-NetNeighbor", "随机MAC"]) {
      expect(winBody).toContain(tok);
    }

    const instSh = await handleRequest(new Request("https://speedtest.dayai.vip/install.sh"));
    expect(instSh.status).toBe(200);
    const instShBody = await instSh.text();
    expect(instShBody).toContain("https://github.com/bxfzzti/WiFidoctor.git");
    expect(instShBody).toContain("WiFidoctor Skill");
    expect(instShBody).toContain("安装完成");

    const instPs1 = await handleRequest(new Request("https://speedtest.dayai.vip/install.ps1"));
    expect(instPs1.status).toBe(200);
    const instPs1Body = await instPs1.text();
    expect(instPs1Body).toContain("https://github.com/bxfzzti/WiFidoctor/archive/refs/heads/main.zip");
    expect(instPs1Body).toContain("WiFidoctor Skill");
    expect(instPs1Body).toContain("安装完成");

    const instPs1Head = await handleRequest(new Request("https://speedtest.dayai.vip/install.ps1", { method: "HEAD" }));
    expect(instPs1Head.status).toBe(200);
    expect(await instPs1Head.text()).toBe("");
  });

  it("serves SVG icon on GET /icon.svg", async () => {
    const getRes = await handleRequest(new Request("https://speedtest.dayai.vip/icon.svg"));
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("Content-Type")).toContain("image/svg+xml");
    expect(await getRes.text()).toContain("<svg");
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

  it("returns 404 for unknown routes", async () => {
    const res = await handleRequest(new Request("https://speedtest.dayai.vip/nope"));
    expect(res.status).toBe(404);
  });
});
