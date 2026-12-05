// Deviner le nom d'une envie à partir de ce qu'on a sous la main : le titre
// partagé par le téléphone, la page elle-même, ou à défaut le lien.
// Fonctions pures, utilisées côté serveur (aperçus) et côté app (partage).

/** « Produit | Smyths Toys France », « Amazon.fr : Produit : Jouets » → « Produit ». */
export function cleanShopTitle(raw: string, link?: string): string {
  let t = raw.replace(/\s+/g, " ").trim();
  if (!t) return "";
  if (/amazon\./i.test(t) && t.includes(" : ")) {
    t =
      t
        .split(" : ")
        .filter((p) => !/amazon\./i.test(p))
        .sort((a, b) => b.length - a.length)[0] ?? t;
  }
  const host = link ? hostWords(link) : [];
  const parts = t.split(/\s+[|–—-]\s+/);
  while (parts.length > 1) {
    const last = parts[parts.length - 1].toLowerCase();
    const looksLikeShop =
      host.some((w) => last.includes(w)) || /\b(boutique|shop|store|officiel|officielle|france|toys)\b/.test(last);
    if (!looksLikeShop) break;
    parts.pop();
  }
  return parts.join(" - ").replace(/\s+/g, " ").trim().slice(0, 120);
}

function hostWords(link: string): string[] {
  try {
    const host = new URL(link).hostname.replace(/^www\./, "");
    const name = host.split(".").slice(0, -1).join(".");
    return name.split(/[.-]/).filter((w) => w.length >= 3);
  } catch {
    return [];
  }
}

/**
 * La plupart des boutiques mettent le nom du produit dans l'adresse :
 * smythstoys.com/…/lego-friends-la-maison-d-autumn-42653/p/226118.
 */
export function titleFromUrl(raw: string): string {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return "";
  }
  const segments = u.pathname
    .split("/")
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    })
    .map((s) => s.replace(/\.(html?|php|aspx?)$/i, ""))
    .filter((s) => /[-_+]/.test(s) && (s.match(/[a-zà-ÿ]{3,}/gi) ?? []).length >= 2);
  const best = segments.sort((a, b) => b.length - a.length)[0];
  if (!best) return "";
  const t = best
    .replace(/[-_+]+/g, " ")
    .replace(/\b\d{6,}\b/g, "") // références internes
    .replace(/\b([dlj]) (?=[aeiouyhéè])/gi, "$1’") // « la maison d autumn » → « d’autumn »
    .replace(/\s+/g, " ")
    .trim();
  if (t.split(" ").length < 2) return "";
  return (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 120);
}

export function siteName(raw: string): string {
  try {
    return new URL(raw).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Le titre de la page (Open Graph, sinon <title>). */
export function findTitle(html: string, link: string): string {
  const head = html.slice(0, 300_000);
  const og =
    /<meta\b[^>]*(?:property|name)\s*=\s*["'](?:og:title|twitter:title)["'][^>]*>/i.exec(head)?.[0] ?? "";
  const content = /content\s*=\s*["']([^"']+)["']/i.exec(og)?.[1];
  const title = content ?? /<title[^>]*>([^<]{2,300})<\/title>/i.exec(head)?.[1] ?? "";
  return cleanShopTitle(decode(title), link);
}

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}
