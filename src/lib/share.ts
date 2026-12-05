// Ce qu'un téléphone envoie quand on « partage » une page vers l'app :
// selon le navigateur, le lien arrive dans `url` ou au milieu de `text`,
// et le titre traîne souvent le nom de la boutique.
import { cleanShopTitle, siteName, titleFromUrl } from "@convex/titles";

const URL_RE = /https?:\/\/[^\s<>"']+/i;
const URL_RE_ALL = /https?:\/\/[^\s<>"']+/gi;

const trimUrl = (s: string) => s.replace(/[).,;!?»]+$/, "");

export function sharedLink(url?: string | null, text?: string | null): string | undefined {
  for (const s of [url, text]) {
    const m = s ? URL_RE.exec(s) : null;
    if (m) return trimUrl(m[0]);
  }
  return undefined;
}

export function sharedTitle(title?: string | null, text?: string | null, link?: string): string {
  let t = (title ?? "").trim();
  // Sans titre : le texte partagé, moins le lien.
  if (!t && text) t = text.replace(URL_RE_ALL, "").trim();
  return cleanShopTitle(t, link);
}

/**
 * Le nom à donner à une envie partagée. `guessed` : le nom vient du lien,
 * le serveur pourra le remplacer par le vrai nom de la page.
 */
export function wishName(title: string, url?: string): { title: string; guessed: boolean } {
  if (title) return { title, guessed: false };
  if (!url) return { title: "", guessed: false };
  const fromUrl = titleFromUrl(url);
  return { title: fromUrl || `Lien ${siteName(url)}`.trim(), guessed: true };
}

export type PastedItem = { title: string; url?: string; guessed: boolean };

/**
 * Un collage en vrac : liens les uns après les autres, liste copiée d'une
 * note, ou idées sans lien (« un vélo rouge »), une par ligne.
 */
export function parsePasted(text: string): PastedItem[] {
  const out: PastedItem[] = [];
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const urls = (line.match(URL_RE_ALL) ?? []).map(trimUrl);
    const rest = line
      .replace(URL_RE_ALL, " ")
      .replace(/^[\s\-*•·–—\d.)]+/, "")
      .replace(/[\s:–—-]+$/, "")
      .trim();
    if (urls.length === 0) {
      if (rest.length >= 2) out.push({ title: rest.slice(0, 120), guessed: false });
      continue;
    }
    for (const url of urls) {
      if (seen.has(url)) continue;
      seen.add(url);
      // Un seul lien sur la ligne : le texte autour est son nom.
      const around = urls.length === 1 ? cleanShopTitle(rest, url) : "";
      const name = wishName(around.length >= 12 ? around : "", url);
      out.push({ ...name, url });
    }
  }
  return out.slice(0, 50);
}
