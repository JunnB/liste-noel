import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { findTitle, titleFromUrl } from "./titles";
import { canManageList, fail, isSurprise, requireUser } from "./lib";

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

/**
 * Les grandes boutiques (Amazon, LEGO, Fnac…) bloquent les robots : leur page
 * ne donne rien. Pour certaines, l'image produit se déduit du lien lui-même.
 */
export function imageFromLink(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  // Amazon : l'identifiant produit (ASIN) suffit pour l'image du catalogue.
  if (/(^|\.)amazon\.[a-z.]+$/.test(host)) {
    const asin = /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/ASIN|o\/ASIN)\/([A-Z0-9]{10})(?=[/?#]|$)/i.exec(url.pathname)?.[1];
    if (asin) return `https://m.media-amazon.com/images/P/${asin.toUpperCase()}.01._SCLZZZZZZZ_.jpg`;
  }
  // LEGO : le numéro du set est à la fin du lien ; Rebrickable en a la photo.
  if (host === "lego.com" || host.endsWith(".lego.com")) {
    const set = /\/product\/(?:[^/?#]*-)?(\d{4,7})(?=[/?#]|$)/i.exec(url.pathname)?.[1];
    if (set) return `https://cdn.rebrickable.com/media/sets/${set}-1.jpg`;
  }
  return null;
}

/** Vérifie qu'une image déduite existe vraiment (Amazon renvoie un GIF vide sinon). */
async function imageExists(src: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(src, { signal: controller.signal });
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/") || !res.body) return false;
    const reader = res.body.getReader();
    let size = 0;
    while (size < 2000) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
    }
    await reader.cancel().catch(() => {});
    return size >= 2000;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPage(start: string): Promise<{ html: string | null; url: URL } | null> {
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
      // Page bloquée ou pas du HTML : on garde l'adresse finale (liens courts).
      if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html") || !res.body) {
        await res.body?.cancel().catch(() => {});
        return { html: null, url };
      }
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
    const start = isPublicHttpUrl(url);
    let image: string | null = null;
    let title = "";
    // D'abord ce qu'on peut déduire du lien, sans dépendre de la page.
    const direct = start && imageFromLink(start);
    if (direct && (await imageExists(direct))) image = direct;
    const needTitle = await ctx.runQuery(internal.previews.wantsTitle, { wishId });
    if (!image || needTitle) {
      const page = await fetchPage(url);
      if (page?.html) {
        image ??= findImage(page.html, page.url);
        title = findTitle(page.html, page.url.toString());
      }
      // Lien court (amzn.eu/d/…) : l'adresse finale contient souvent le nom.
      if (!title && page && page.url.toString() !== start?.toString()) title = titleFromUrl(page.url.toString());
      // Lien court (amzn.eu…) : l'adresse finale peut donner l'image.
      const guessed = !image && page && page.url.toString() !== start?.toString() ? imageFromLink(page.url) : null;
      if (guessed && (await imageExists(guessed))) image = guessed;
    }
    await ctx.runMutation(internal.previews.savePreview, { wishId, url, image: image ?? undefined, title: title || undefined });
  },
});

export const wantsTitle = internalQuery({
  args: { wishId: v.id("wishes") },
  returns: v.boolean(),
  handler: async (ctx, { wishId }) => !!(await ctx.db.get("wishes", wishId))?.autoTitle,
});

export const savePreview = internalMutation({
  args: { wishId: v.id("wishes"), url: v.string(), image: v.optional(v.string()), title: v.optional(v.string()) },
  handler: async (ctx, { wishId, url, image, title }) => {
    const wish = await ctx.db.get("wishes", wishId);
    // Le lien a pu changer entre-temps : on n'écrase pas un aperçu plus récent.
    if (!wish || wish.url !== url) return;
    // Photo choisie à la main entre-temps : seul le nom peut encore changer.
    if (wish.manualImage) image = wish.image;
    // Rien trouvé (site qui bloque) : Claude cherche le produit ailleurs, une fois.
    if (!image && !wish.aiTried && !wish.manualImage && process.env.ANTHROPIC_API_KEY) {
      await ctx.scheduler.runAfter(Math.round(Math.random() * 30_000), internal.aiImage.findForWish, { wishId });
    }
    await ctx.db.patch("wishes", wishId, {
      image,
      previewOf: url,
      previewVersion: PREVIEW_VERSION,
      // Nom deviné depuis le lien : le vrai nom de la page le remplace.
      ...(wish.autoTitle ? { autoTitle: undefined, ...(title && title.length >= 3 ? { title } : {}) } : {}),
    });
  },
});

// À augmenter quand la recherche d'image s'améliore : les envies sans image
// cherchées avec une version plus ancienne sont retentées.
const PREVIEW_VERSION = 2;

/**
 * Cherche l'aperçu des envies qui n'en ont pas encore (envies importées,
 * ou cherchées avant une amélioration). Lancé à chaque déploiement ; ne
 * relance jamais deux fois la même version.
 */
export const backfill = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    let n = 0;
    let ai = 0;
    const withAi = !!process.env.ANTHROPIC_API_KEY;
    for await (const w of ctx.db.query("wishes")) {
      // Déjà cherchée sans succès : au tour de Claude (une seule fois, 30 par déploiement).
      if (withAi && w.url && !w.image && !w.manualImage && !w.aiTried && !w.archived && (w.previewVersion ?? 1) >= PREVIEW_VERSION && ai < 30) {
        await ctx.scheduler.runAfter(ai * 15_000, internal.aiImage.findForWish, { wishId: w._id });
        ai++;
        continue;
      }
      if (!w.url || w.image || w.manualImage || w.archived || (w.previewVersion ?? 1) >= PREVIEW_VERSION) continue;
      await ctx.db.patch("wishes", w._id, { previewVersion: PREVIEW_VERSION });
      await ctx.scheduler.runAfter(n * 400, internal.previews.fetchPreview, { wishId: w._id, url: w.url });
      n++;
    }
    return n + ai;
  },
});

export const wishForAi = internalQuery({
  args: { wishId: v.id("wishes") },
  handler: async (ctx, { wishId }) => {
    const w = await ctx.db.get("wishes", wishId);
    if (!w || w.image || w.manualImage || w.aiTried || w.archived) return null;
    return { title: w.title, url: w.url };
  },
});

export const wishForAiByUser = internalQuery({
  args: { wishId: v.id("wishes") },
  handler: async (ctx, { wishId }) => {
    const userId = await requireUser(ctx);
    const w = await ctx.db.get("wishes", wishId);
    if (!w) fail("Cette envie n'existe plus.");
    const ok = isSurprise(w) ? w.addedBy === userId : await canManageList(ctx, userId, w.ownerId);
    if (!ok) fail("Tu ne peux modifier que ce que tu as écrit.");
    return { title: w.title, url: w.url };
  },
});

export const saveAiImage = internalMutation({
  args: { wishId: v.id("wishes"), image: v.optional(v.string()), force: v.optional(v.boolean()) },
  handler: async (ctx, { wishId, image, force }) => {
    const w = await ctx.db.get("wishes", wishId);
    if (!w) return;
    if (force && image) {
      if (w.photoId) await ctx.storage.delete(w.photoId);
      await ctx.db.patch("wishes", wishId, { image, photoId: undefined, manualImage: true, aiTried: true });
      return;
    }
    // Entre-temps, une image est arrivée ou a été choisie : on n'y touche pas.
    if (w.image || w.manualImage) return void (await ctx.db.patch("wishes", wishId, { aiTried: true }));
    await ctx.db.patch("wishes", wishId, { image, aiTried: true });
  },
});
