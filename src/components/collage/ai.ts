/**
 * Faire chercher les images par Claude ou Grok, avec l'abonnement de
 * l'utilisateur : on prépare la demande, il la colle dans son appli, puis
 * colle la réponse ici. Rien ne passe par une API payante.
 */
export function buildPrompt(items: { title: string; url?: string }[]) {
  const lines = items.map((w, i) => `${i + 1}. ${w.title}${w.url ? ` (${w.url})` : ""}`);
  return `Je prépare une liste de Noël et il me manque les photos de ces jouets. Pour chacun, cherche sur le web le produit exact (même référence, même modèle), de préférence sur le site de la marque, sinon chez un grand revendeur (Amazon, Fnac, Cultura, JouéClub, King Jouet…). Donne l'adresse directe de l'image principale du produit (un lien qui s'ouvre sur l'image seule, souvent en .jpg, .png ou .webp), pas l'adresse de la page.

Réponds uniquement avec une ligne par jouet, avec le même numéro :
1. https://…
Si tu ne trouves pas d'image sûre, écris « 2. rien ».

${lines.join("\n")}`;
}

/** « 1. https://… » → numéro et lien. Tolère le markdown et le texte autour. */
export function parseAnswer(text: string): Map<number, string> {
  const out = new Map<number, string>();
  for (const line of text.split(/\r?\n/)) {
    const n = /^\s*[*-]?\s*\**\s*(\d{1,2})\s*[.)\-:]/.exec(line)?.[1];
    // Lien markdown [texte](url) ou lien brut.
    const url = /\((https:\/\/[^)\s]+)\)/.exec(line)?.[1] ?? /https:\/\/[^\s<>"')\]]+/.exec(line)?.[0];
    if (n && url && !out.has(Number(n))) out.set(Number(n), url.replace(/[.,;]+$/, ""));
  }
  return out;
}

