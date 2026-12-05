// Ce qu'un téléphone envoie quand on « partage » une page vers l'app :
// selon le navigateur, le lien arrive dans `url` ou au milieu de `text`,
// et le titre traîne souvent le nom de la boutique.

const URL_RE = /https?:\/\/[^\s<>"']+/i;

export function sharedLink(url?: string | null, text?: string | null): string | undefined {
  for (const s of [url, text]) {
    const m = s ? URL_RE.exec(s) : null;
    if (m) return m[0].replace(/[).,;!?]+$/, "");
  }
  return undefined;
}

export function sharedTitle(title?: string | null, text?: string | null, link?: string): string {
  let t = (title ?? "").trim();
  // Sans titre : le texte partagé, moins le lien.
  if (!t && text) t = text.replace(URL_RE, "").trim();
  if (!t) return "";
  // « Amazon.fr : LEGO Star Wars… : Jeux et Jouets » → le morceau le plus long.
  if (/amazon\./i.test(t) && t.includes(" : ")) {
    t = t
      .split(" : ")
      .filter((p) => !/amazon\./i.test(p))
      .sort((a, b) => b.length - a.length)[0] ?? t;
  }
  // « Produit | Smyths Toys France » ou « Produit - Fnac » : on enlève la boutique.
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
