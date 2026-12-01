(function () {
  const docEl = document.documentElement;
  const isEn = docEl.lang.startsWith("en");

  // 1. Scroll reveal observer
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
  } else {
    reveals.forEach((el) => el.classList.add("visible"));
  }

  // 2. Hero interactive terminal simulator
  const termCmd = document.getElementById("term-cmd");
  const termLines = document.getElementById("term-lines");
  const btnBefore = document.getElementById("btn-sim-before");
  const btnAfter = document.getElementById("btn-sim-after");
  const btnReplay = document.getElementById("btn-sim-replay");

  const scenarios = isEn
    ? {
        before: {
          cmd: "~ % ./diagnose_mac.sh --quick",
          lines: [
            "<span class='tag-dim'>[1/5] Active Interface: en0 | Main Gateway: 192.168.31.1</span>",
            "<span class='tag-warn'>[2/5] Ethernet en0 media: 100baseTX (full-duplex) -> 4-wire 100M cap!</span>",
            "<span class='tag-ok'>[3/5] Seg 1 (Child Router): avg 0.58 ms | jitter 0.11 ms</span>",
            "<span class='tag-red'>[3/5] Seg 2 (Wireless Mesh Backhaul): avg 118.4 ms | jitter 44.2 ms | 6.7% loss</span>",
            "<span class='tag-ok'>[4/5] Verdict: Replace 4-wire flat cable (¥15) + lock backhaul to 80MHz Ch.36</span>",
          ],
        },
        after: {
          cmd: "~ % ./diagnose_mac.sh",
          lines: [
            "<span class='tag-dim'>[1/5] Active Interface: en0 | Main Gateway: 192.168.31.1</span>",
            "<span class='tag-ok'>[2/5] Ethernet en0 media: 1000baseT (full-duplex) -> Gigabit OK</span>",
            "<span class='tag-ok'>[3/5] Seg 2 (Main Router, under backup): avg 3.40 ms | jitter 0.99 ms | 0% loss</span>",
            "<span class='tag-ok'>[4/5] Apple networkQuality: Down 520+ Mbps | Up 48 Mbps | Responsiveness High</span>",
            "<span class='tag-ok'>[5/5] Report: All 3 segments GREEN · Cost spent: ¥15 Cat6 round cable</span>",
          ],
        },
      }
    : {
        before: {
          cmd: "~ % ./diagnose_mac.sh --quick",
          lines: [
            "<span class='tag-dim'>[1/5] 当前出口: en0 | 自动识别主路由网关: 192.168.31.1</span>",
            "<span class='tag-warn'>[2/5] 物理层警告: 有线协商为 100baseTX (4芯线/百兆口卡死 94 Mbps)</span>",
            "<span class='tag-ok'>[3/5] 分段1 (本机 → 身边子路由): avg 0.58 ms | 抖动 0.11 ms</span>",
            "<span class='tag-red'>[3/5] 分段2 (无线 Mesh 回程 → 主路由): avg 118.4 ms | 抖动 44.2 ms | 丢包 6.7%</span>",
            "<span class='tag-ok'>[4/5] 诊断结论: 换 ¥15 六类8芯圆线 + 拆双频Mesh粘连，无需换千元路由器</span>",
          ],
        },
        after: {
          cmd: "~ % ./diagnose_mac.sh",
          lines: [
            "<span class='tag-dim'>[1/5] 当前出口: en0 | 自动识别主路由网关: 192.168.31.1</span>",
            "<span class='tag-ok'>[2/5] 物理层达标: 1000baseT 全双工千兆握手成功</span>",
            "<span class='tag-ok'>[3/5] 分段2 (手机传照片备份满载下): avg 3.40 ms | 抖动 0.99 ms | 0% 丢包</span>",
            "<span class='tag-ok'>[4/5] 负载测速 networkQuality: 下行 520+ Mbps · 响应度 High (无缓冲膨胀)</span>",
            "<span class='tag-ok'>[5/5] 体检评级: 🟢 三段全绿 · 实付硬件成本 ¥15</span>",
          ],
        },
      };

  let currentMode = "before";
  let timers = [];

  function renderScenario(mode) {
    currentMode = mode;
    timers.forEach(clearTimeout);
    timers = [];
    if (btnBefore && btnAfter) {
      btnBefore.classList.toggle("active", mode === "before");
      btnAfter.classList.toggle("active", mode === "after");
    }
    const data = scenarios[mode];
    if (!termCmd || !termLines) return;
    termCmd.textContent = data.cmd;
    termLines.innerHTML = "";
    data.lines.forEach((html, idx) => {
      const p = document.createElement("p");
      p.className = "term-line";
      p.innerHTML = html;
      termLines.appendChild(p);
      const t = setTimeout(() => p.classList.add("show"), 90 + idx * 170);
      timers.push(t);
    });
  }

  if (btnBefore) btnBefore.addEventListener("click", () => renderScenario("before"));
  if (btnAfter) btnAfter.addEventListener("click", () => renderScenario("after"));
  if (btnReplay) btnReplay.addEventListener("click", () => renderScenario(currentMode));
  renderScenario("before");

  // 3. Interactive 3-Segment Ping Explorer
  const segButtons = document.querySelectorAll(".seg-btn");
  const segThreshold = document.getElementById("seg-threshold");
  const segCulprit = document.getElementById("seg-culprit");
  const segFix = document.getElementById("seg-fix");

  const segData = isEn
    ? {
        s1: {
          threshold: "Wired < 1 ms (jitter < 0.3 ms); Nearby 5G Wi-Fi 1–3 ms",
          culprit: "Device connected to 2.4GHz, stuck on a distant room's Mesh node, or 100baseTX cable.",
          fix: "Wire desktops/NAS to the nearby node with a ¥15 Cat6 8-wire cable; split sticky Mesh SSIDs.",
        },
        s2: {
          threshold: "Wired < 1 ms; Through-wall wireless backhaul 1–5 ms (jitter < 2 ms)",
          culprit: "Dual-band wireless Mesh half-duplex backhaul congestion or 160MHz DFS interference.",
          fix: "Lock wireless backhaul to 80MHz Channel 36, or upgrade with a ¥150 invisible fiber link.",
        },
        s3: {
          threshold: "10–35 ms stable; High RPM under load (no Bufferbloat)",
          culprit: "Background uploads saturating the 30–50M upload pipe, proxy hijacking, or evening ISP congestion.",
          fix: "Verify LAN/domestic DIRECT rules in Clash/Surge; pause background uploads during calls/gaming.",
        },
      }
    : {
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
      if (segThreshold) segThreshold.textContent = info.threshold;
      if (segCulprit) segCulprit.textContent = info.culprit;
      if (segFix) segFix.textContent = info.fix;
    });
  });

  // 4. Quick Start Tabs
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabPanels = document.querySelectorAll(".tab-panel");
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.toggle("active", b === btn));
      tabPanels.forEach((p) => p.classList.toggle("active", p.id === target));
    });
  });

  // 5. One-click copy buttons
  document.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetId = btn.dataset.copyTarget;
      const el = document.getElementById(targetId);
      if (!el) return;
      const text = el.textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = isEn ? "Copied ✓" : "已复制 ✓";
        btn.classList.add("copied");
        setTimeout(() => {
          btn.textContent = orig;
          btn.classList.remove("copied");
        }, 1800);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    });
  });

  docEl.classList.add("ready");
})();
