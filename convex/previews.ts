import { v } from "convex/values";
import { internalAction, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

/** Refuse les adresses internes : on ne va chercher que des pages publiques. */
function isPublicHttpUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== "80" && u.port !== "443") return null;
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host.includes(".") || host === "localhost" || /\.(local|internal|localhost|lan|home|corp)$/.test(host)) return null;
  // Littéraux IP : on refuse les plages privées, de bouclage et de lien local.
  if (/^[\d.]+$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224) return null;
  }
  if (host.includes(":")) return null; // IPv6 littérale : on ne prend pas de risque
  return u;
}

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x2F;/gi, "/");
}

/** Extrait l'image d'aperçu (Open Graph, Twitter, ou image_src) d'une page. */
export function findImage(html: string, base: URL): string | null {
  const head = html.slice(0, 300_000);
  const metas = head.match(/<meta\b[^>]*>/gi) ?? [];
  const wanted = ["og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"];
  const found = new Map<string, string>();
  for (const tag of metas) {
    const key = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /content\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (key && content && !found.has(key)) found.set(key, content);
    if (key === "image" && content && !found.has("itemprop:image")) found.set("itemprop:image", content);
  }
  const link = /<link\b[^>]*rel\s*=\s*["']image_src["'][^>]*>/i.exec(head)?.[0];
  const linkHref = link ? /href\s*=\s*["']([^"']+)["']/i.exec(link)?.[1] : undefined;
  const candidate = wanted.map((k) => found.get(k)).find(Boolean) ?? found.get("itemprop:image") ?? linkHref;
  if (!candidate) return null;
  try {
    const img = new URL(decodeEntities(candidate.trim()), base);
    if (img.protocol === "http:") img.protocol = "https:"; // pas de contenu mixte
    if (img.protocol !== "https:") return null;
    return img.toString().slice(0, 2000);
  } catch {
    return null;
  }
}

async function fetchPage(start: string): Promise<{ html: string; url: URL } | null> {
  let url = isPublicHttpUrl(start);
  for (let hop = 0; url && hop < 4; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(url, {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; SousLeSapin/1.0; +aperçu de liens de listes de Noël)",
          accept: "text/html,application/xhtml+xml",
          "accept-language": "fr-FR,fr;q=0.9,en;q=0.6",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        url = loc ? isPublicHttpUrl(new URL(loc, url).toString()) : null;
        continue;
      }
      if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html") || !res.body) return null;
      // On ne lit que le début de la page : les balises utiles sont dans <head>.
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (size < 400_000) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
        if (new TextDecoder().decode(value).includes("</head>")) break;
      }
      await reader.cancel().catch(() => {});
      const all = new Uint8Array(size);
      let off = 0;
      for (const c of chunks) {
        all.set(c, off);
        off += c.length;
      }
      return { html: new TextDecoder().decode(all), url };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export const fetchPreview = internalAction({
  args: { wishId: v.id("wishes"), url: v.string() },
  handler: async (ctx, { wishId, url }) => {
    const page = await fetchPage(url);
    const image = page ? findImage(page.html, page.url) : null;
    await ctx.runMutation(internal.previews.savePreview, { wishId, url, image: image ?? undefined });
  },
});

export const savePreview = internalMutation({
  args: { wishId: v.id("wishes"), url: v.string(), image: v.optional(v.string()) },
  handler: async (ctx, { wishId, url, image }) => {
    const wish = await ctx.db.get("wishes", wishId);
    // Le lien a pu changer entre-temps : on n'écrase pas un aperçu plus récent.
    if (!wish || wish.url !== url) return;
    await ctx.db.patch("wishes", wishId, { image, previewOf: url });
  },
});
