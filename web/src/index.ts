import { INSTALL_PS1, INSTALL_SCRIPT, MAC_SCRIPT, WIN_SCRIPT } from "./scripts.ts";
import { SPEEDTEST_HTML } from "./ui.ts";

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

function noStoreJson(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}

function handleMeta(request: Request): Response {
  const cf = (request as Request & { cf?: Record<string, unknown> }).cf ?? {};
  const clientIp = request.headers.get("CF-Connecting-IP");
  return noStoreJson({
    ipMasked: maskIp(clientIp),
    colo: typeof cf.colo === "string" ? cf.colo : "LOCAL",
    country: typeof cf.country === "string" ? cf.country : "",
    region: typeof cf.region === "string" ? cf.region : "",
    city: typeof cf.city === "string" ? cf.city : "",
    asn: typeof cf.asn === "number" ? cf.asn : null,
    asOrganization: typeof cf.asOrganization === "string" ? cf.asOrganization : "",
  });
}

/**
 * Core Worker request handler exported for both production and unit tests.
 */
export async function handleRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const isRead = request.method === "GET" || request.method === "HEAD";

  if (isRead && url.pathname === "/") {
    return new Response(request.method === "HEAD" ? null : SPEEDTEST_HTML, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  }

  if (isRead && url.pathname === "/icon.svg") {
    return new Response(request.method === "HEAD" ? null : ICON_SVG, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  if (isRead && url.pathname === "/mac.sh") {
    return new Response(request.method === "HEAD" ? null : MAC_SCRIPT, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  }

  if (isRead && url.pathname === "/win.ps1") {
    return new Response(request.method === "HEAD" ? null : WIN_SCRIPT, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  }

  if (isRead && url.pathname === "/install.sh") {
    return new Response(request.method === "HEAD" ? null : INSTALL_SCRIPT, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  }

  if (isRead && url.pathname === "/install.ps1") {
    return new Response(request.method === "HEAD" ? null : INSTALL_PS1, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  }

  if (request.method === "GET" && url.pathname === "/api/meta") {
    return handleMeta(request);
  }

  return noStoreJson({ error: "Not found" }, 404);
}

export default {
  async fetch(request: Request, _env: unknown, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    try {
      const response = await handleRequest(request);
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
