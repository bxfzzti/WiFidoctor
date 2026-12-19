import { APPLE_TOUCH_ICON_PNG_BASE64 } from "./iconPng.ts";
import { OG_JPG_BASE64 } from "./ogJpg.ts";
import { ABOUT_HTML, ADSENSE_PUB_ID, buildAdsTxt, getAdsenseMetaTag, PRIVACY_HTML } from "./pages.ts";
import { SPEEDTEST_HTML } from "./ui.ts";

const CANONICAL_HOST = "speedtest.dayai.vip";

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#141824"/>
      <stop offset="100%" stop-color="#07090e"/>
    </linearGradient>
    <linearGradient id="accent" x1="20" y1="24" x2="108" y2="104" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2997ff"/>
      <stop offset="55%" stop-color="#30d158"/>
      <stop offset="100%" stop-color="#5e5ce6"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="30" fill="url(#bg)"/>
  <rect x="2" y="2" width="124" height="124" rx="28" stroke="rgba(255,255,255,0.14)" stroke-width="2"/>
  <circle cx="64" cy="64" r="40" stroke="url(#accent)" stroke-width="3" stroke-opacity="0.32"/>
  <circle cx="64" cy="64" r="24" stroke="url(#accent)" stroke-width="3" stroke-opacity="0.58"/>
  <path d="M24 66H44L54 44L68 86L79 58L86 66H104" stroke="url(#accent)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="64" cy="24" r="4.5" fill="#30d158"/>
</svg>`;

const BASE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const HTML_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https:; frame-ancestors 'none'; base-uri 'self'";

const CACHEABLE_PATHS = new Set([
  "/",
  "/privacy",
  "/privacy/",
  "/about",
  "/about/",
  "/ads.txt",
  "/icon.svg",
  "/apple-touch-icon.png",
  "/og.jpg",
  "/robots.txt",
  "/sitemap.xml",
  "/mac.sh",
  "/win.ps1",
  "/install.sh",
  "/install.ps1",
]);
const etagMemo = new Map<string, string>();
let cachedPngBuffer: ArrayBuffer | null = null;
let cachedOgBuffer: ArrayBuffer | null = null;

function decodeBase64ToBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

function getAppleTouchIconBytes(): ArrayBuffer {
  if (!cachedPngBuffer) cachedPngBuffer = decodeBase64ToBuffer(APPLE_TOUCH_ICON_PNG_BASE64);
  return cachedPngBuffer;
}

function getOgJpgBytes(): ArrayBuffer {
  if (!cachedOgBuffer) cachedOgBuffer = decodeBase64ToBuffer(OG_JPG_BASE64);
  return cachedOgBuffer;
}

/**
 * Compute a deterministic weak ETag (preserved through edge gzip/brotli compression).
 */
export function computeEtag(content: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < content.length; i++) {
    const ch = content.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `W/"wfd-${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}"`;
}

const BUILD_VERSION_KEY = computeEtag(`${SPEEDTEST_HTML}|${ADSENSE_PUB_ID}`).replace(/[^a-zA-Z0-9-]/g, "");

function canonicalLinkHeader(url: URL, canonicalPath: string): Record<string, string> {
  if (url.hostname === CANONICAL_HOST) return {};
  return { Link: `<https://${CANONICAL_HOST}${canonicalPath}>; rel="canonical"` };
}

function getCachedEtag(key: string, content: string): string {
  let tag = etagMemo.get(key);
  if (!tag) {
    tag = computeEtag(content);
    etagMemo.set(key, tag);
  }
  return tag;
}

function matchesIfNoneMatch(headerVal: string | null, etag: string | null): boolean {
  if (!headerVal || !etag) return false;
  const trimmed = headerVal.trim();
  if (trimmed === "*") return true;
  const normTarget = etag.replace(/^W\//, "");
  return trimmed
    .split(",")
    .map((t) => t.trim().replace(/^W\//, ""))
    .includes(normTarget);
}

function cachedTextResponse(
  request: Request,
  key: string,
  body: string,
  contentType: string,
  cacheControl: string,
  extraHeaders?: Record<string, string>,
): Response {
  const etag = getCachedEtag(key, body);
  const headers: Record<string, string> = {
    ...BASE_SECURITY_HEADERS,
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
    ETag: etag,
    ...extraHeaders,
  };
  if (matchesIfNoneMatch(request.headers.get("If-None-Match"), etag)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(request.method === "HEAD" ? null : body, { status: 200, headers });
}

function cachedBinaryResponse(
  request: Request,
  key: string,
  bytes: ArrayBuffer,
  etagSeed: string,
  contentType: string,
  cacheControl: string,
): Response {
  const etag = getCachedEtag(key, etagSeed);
  const headers: Record<string, string> = {
    ...BASE_SECURITY_HEADERS,
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
    ETag: etag,
  };
  if (matchesIfNoneMatch(request.headers.get("If-None-Match"), etag)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(request.method === "HEAD" ? null : bytes, { status: 200, headers });
}

/**
 * Mask the trailing segments of an IPv4 or IPv6 address for privacy-safe telemetry.
 */
export function maskIp(ip: string | null): string {
  if (!ip) return "unknown";
  const trimmed = ip.trim();
  if (trimmed.includes(".")) {
    const parts = trimmed.split(".");
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
    }
  }
  if (trimmed.includes(":")) {
    const parts = trimmed.split(":");
    const keep = Math.min(4, parts.length);
    return `${parts.slice(0, keep).join(":")}:xxxx:xxxx`;
  }
  return "masked";
}

function noStoreJson(data: unknown, status = 200, headOnly = false): Response {
  const headers: Record<string, string> = {
    ...BASE_SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate",
  };
  return new Response(headOnly ? null : JSON.stringify(data), { status, headers });
}

function handleMeta(request: Request): Response {
  const cf = (request as Request & { cf?: Record<string, unknown> }).cf ?? {};
  const clientIp = request.headers.get("CF-Connecting-IP");
  return noStoreJson(
    {
      ipMasked: maskIp(clientIp),
      colo: typeof cf.colo === "string" ? cf.colo : "LOCAL",
      country: typeof cf.country === "string" ? cf.country : "",
      region: typeof cf.region === "string" ? cf.region : "",
      city: typeof cf.city === "string" ? cf.city : "",
      asn: typeof cf.asn === "number" ? cf.asn : null,
      asOrganization: typeof cf.asOrganization === "string" ? cf.asOrganization : "",
    },
    200,
    request.method === "HEAD",
  );
}

/**
 * Core Worker request handler exported for both production and unit tests.
 */
export async function handleRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const isRead = request.method === "GET" || request.method === "HEAD";

  if (isRead && url.pathname === "/") {
    const adsMeta = getAdsenseMetaTag();
    const rootHtml = adsMeta ? SPEEDTEST_HTML.replace("</head>", `${adsMeta}</head>`) : SPEEDTEST_HTML;
    return cachedTextResponse(
      request,
      "/",
      rootHtml,
      "text/html; charset=utf-8",
      "public, max-age=60, s-maxage=60, must-revalidate",
      {
        Vary: "Accept-Encoding",
        "Content-Security-Policy": HTML_CSP,
        ...canonicalLinkHeader(url, "/"),
      },
    );
  }

  if (isRead && (url.pathname === "/privacy" || url.pathname === "/privacy/")) {
    return cachedTextResponse(
      request,
      "/privacy",
      PRIVACY_HTML,
      "text/html; charset=utf-8",
      "public, max-age=300, s-maxage=300, must-revalidate",
      {
        Vary: "Accept-Encoding",
        "Content-Security-Policy": HTML_CSP,
        ...canonicalLinkHeader(url, "/privacy"),
      },
    );
  }

  if (isRead && (url.pathname === "/about" || url.pathname === "/about/")) {
    return cachedTextResponse(
      request,
      "/about",
      ABOUT_HTML,
      "text/html; charset=utf-8",
      "public, max-age=300, s-maxage=300, must-revalidate",
      {
        Vary: "Accept-Encoding",
        "Content-Security-Policy": HTML_CSP,
        ...canonicalLinkHeader(url, "/about"),
      },
    );
  }

  if (isRead && url.pathname === "/ads.txt") {
    return cachedTextResponse(
      request,
      "/ads.txt",
      buildAdsTxt(),
      "text/plain; charset=utf-8",
      "public, max-age=3600, s-maxage=3600",
    );
  }

  if (isRead && url.pathname === "/icon.svg") {
    return cachedTextResponse(
      request,
      "/icon.svg",
      ICON_SVG,
      "image/svg+xml; charset=utf-8",
      "public, max-age=86400, s-maxage=86400",
    );
  }

  if (isRead && url.pathname === "/apple-touch-icon.png") {
    return cachedBinaryResponse(
      request,
      "/apple-touch-icon.png",
      getAppleTouchIconBytes(),
      APPLE_TOUCH_ICON_PNG_BASE64,
      "image/png",
      "public, max-age=86400, s-maxage=86400",
    );
  }

  if (isRead && url.pathname === "/og.jpg") {
    return cachedBinaryResponse(
      request,
      "/og.jpg",
      getOgJpgBytes(),
      OG_JPG_BASE64,
      "image/jpeg",
      "public, max-age=86400, s-maxage=86400",
    );
  }

  if (isRead && url.pathname === "/robots.txt") {
    return cachedTextResponse(
      request,
      "/robots.txt",
      "User-agent: *\nAllow: /\nSitemap: https://speedtest.dayai.vip/sitemap.xml\n",
      "text/plain; charset=utf-8",
      "public, max-age=3600, s-maxage=3600",
    );
  }

  if (isRead && url.pathname === "/sitemap.xml") {
    return cachedTextResponse(
      request,
      "/sitemap.xml",
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://speedtest.dayai.vip/</loc></url>\n  <url><loc>https://speedtest.dayai.vip/about</loc></url>\n  <url><loc>https://speedtest.dayai.vip/privacy</loc></url>\n</urlset>\n',
      "application/xml; charset=utf-8",
      "public, max-age=3600, s-maxage=3600",
    );
  }

  if (
    isRead &&
    (url.pathname === "/mac.sh" ||
      url.pathname === "/win.ps1" ||
      url.pathname === "/install.sh" ||
      url.pathname === "/install.ps1")
  ) {
    const scripts = await import("./scripts.ts");
    const scriptMap: Record<string, string> = {
      "/mac.sh": scripts.MAC_SCRIPT,
      "/win.ps1": scripts.WIN_SCRIPT,
      "/install.sh": scripts.INSTALL_SCRIPT,
      "/install.ps1": scripts.INSTALL_PS1,
    };
    return cachedTextResponse(
      request,
      url.pathname,
      scriptMap[url.pathname],
      "text/plain; charset=utf-8",
      "public, max-age=60, s-maxage=60, stale-while-revalidate=3600",
    );
  }

  if (isRead && url.pathname === "/api/meta") {
    return handleMeta(request);
  }

  return noStoreJson({ error: "Not found" }, 404, request.method === "HEAD");
}

export default {
  async fetch(request: Request, _env: unknown, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    try {
      const canEdgeCache = request.method === "GET" && CACHEABLE_PATHS.has(url.pathname);
      const edgeCache =
        canEdgeCache && typeof caches !== "undefined" && "default" in caches
          ? (caches as unknown as { default: Cache }).default
          : null;
      const cacheKey = edgeCache
        ? new Request(`${url.origin}${url.pathname}?__v=${BUILD_VERSION_KEY}`, { method: "GET" })
        : null;

      if (edgeCache && cacheKey) {
        const hit = await edgeCache.match(cacheKey);
        if (hit) {
          const hitEtag = hit.headers.get("ETag");
          if (matchesIfNoneMatch(request.headers.get("If-None-Match"), hitEtag)) {
            return new Response(null, { status: 304, headers: hit.headers });
          }
          return hit;
        }
      }

      const response = await handleRequest(request);
      if (edgeCache && cacheKey && response.status === 200) {
        ctx.waitUntil(edgeCache.put(cacheKey, response.clone()));
      }
      console.log(
        JSON.stringify({
          message: "request handled",
          method: request.method,
          path: url.pathname,
          status: response.status,
        }),
      );
      return response;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(
        JSON.stringify({
          message: "unhandled error",
          method: request.method,
          path: url.pathname,
          error: message,
        }),
      );
      return noStoreJson({ error: "Internal server error" }, 500);
    }
  },
} satisfies ExportedHandler;
