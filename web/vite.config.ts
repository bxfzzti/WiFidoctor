import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { transformSync } from "esbuild";

function parseTemplateLiteral(tsCode: string): string | null {
  const start = tsCode.indexOf("`");
  const end = tsCode.lastIndexOf("`");
  if (start === -1 || end <= start) return null;
  const body = tsCode.slice(start + 1, end);
  let out = "";
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "\\" && i + 1 < body.length) {
      const next = body[++i];
      if (next === "n") out += "\n";
      else if (next === "r") out += "\r";
      else if (next === "t") out += "\t";
      else if (next === "\\") out += "\\";
      else if (next === "`") out += "`";
      else if (next === "$") out += "$";
      else out += "\\" + next;
    } else {
      out += ch;
    }
  }
  return out;
}

function minifySpeedtestHtml(): Plugin {
  return {
    name: "minify-speedtest-html",
    enforce: "pre",
    transform(code, id) {
      const normId = id.replace(/\\/g, "/");
      if (!normId.endsWith("/src/ui.ts")) return null;
      const rawHtml = parseTemplateLiteral(code);
      if (!rawHtml || !rawHtml.includes("<!doctype html>")) return null;

      // Single source of truth: transpile src/logic.ts and inject into browser <script>
      const logicPath = resolve(dirname(id), "logic.ts");
      this.addWatchFile(logicPath);
      const logicTs = readFileSync(logicPath, "utf8");
      const logicJs = transformSync(logicTs, {
        loader: "ts",
        target: "es2020",
        charset: "utf8",
      })
        .code.replace(/\bexport\s+/g, "")
        .trim();

      const mergedHtml = rawHtml.replace("/*__WIFIDOCTOR_LOGIC__*/", () => logicJs);

      const stash: string[] = [];
      const hold = (s: string) => `\x00HOLD_${stash.push(s) - 1}\x00`;

      let html = mergedHtml.replace(/<style>([\s\S]*?)<\/style>/gi, (_, css: string) => {
        const out = transformSync(css, { loader: "css", minify: true, charset: "utf8" }).code.trim();
        return hold(`<style>${out}</style>`);
      });

      html = html.replace(/<script>([\s\S]*?)<\/script>/gi, (_, js: string) => {
        const out = transformSync(js, {
          loader: "js",
          minifyWhitespace: true,
          minifySyntax: true,
          minifyIdentifiers: false,
          charset: "utf8",
        }).code.trim();
        return hold(`<script>${out}</script>`);
      });

      html = html.replace(/<(pre|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, (m: string) => hold(m));
      html = html.replace(/<!--[\s\S]*?-->/g, "");
      html = html.replace(/^[ \t]+/gm, "").replace(/\n+/g, "\n").replace(/>\n+</g, "><");
      html = html.replace(/\x00HOLD_(\d+)\x00/g, (_, idx: string) => stash[Number(idx)]);

      return {
        code: `export const SPEEDTEST_HTML = ${JSON.stringify(html)};\n`,
        map: null,
      };
    },
  };
}

export default defineConfig({
  plugins: [minifySpeedtestHtml(), cloudflare()],
});
