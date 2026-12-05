// Lecture du prix d'une page produit (sans dépendance Convex : testable seul).

/** Lit un montant « 12,99 », « 1 299.00 » ou « 12.99 » ; null si absurde. */
function parsePrice(raw: unknown): number | null {
  if (typeof raw === "number") return raw > 0 && raw < 100_000 ? Math.round(raw * 100) / 100 : null;
  if (typeof raw !== "string") return null;
  let t = raw.replace(/[\s\u00a0\u202f€]/g, "").replace(/EUR/i, "");
  if (!/^\d[\d.,]*$/.test(t)) return null;
  // Le dernier séparateur suivi de 1 ou 2 chiffres est la virgule décimale.
  const m = /^(.*?)[.,](\d{1,2})$/.exec(t);
  t = m ? `${m[1].replace(/[.,]/g, "")}.${m[2]}` : t.replace(/[.,]/g, "");
  return parsePrice(Number(t));
}

/**
 * Le prix affiché par la page produit, s'il est lisible : données structurées
 * (JSON-LD Product/Offer), balises Open Graph produit, ou microdonnées. Les
 * prix dans une autre devise que l'euro sont ignorés.
 */
export function findPrice(html: string): number | null {
  const page = html.slice(0, 400_000);
  const euro = (cur: unknown) => cur === undefined || cur === null || cur === "" || String(cur).toUpperCase() === "EUR";
  // 1. JSON-LD
  for (const m of page.matchAll(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    const stack: unknown[] = [data];
    while (stack.length) {
      const node = stack.pop();
      if (Array.isArray(node)) {
        stack.push(...node);
        continue;
      }
      if (!node || typeof node !== "object") continue;
      const o = node as Record<string, unknown>;
      const types = ([] as unknown[]).concat(o["@type"] ?? []).map(String);
      if (types.some((t) => /^(Offer|AggregateOffer)$/i.test(t)) && euro(o.priceCurrency)) {
        const spec = o.priceSpecification as Record<string, unknown> | undefined;
        const p = parsePrice(o.price) ?? parsePrice(o.lowPrice) ?? (spec && euro(spec.priceCurrency) ? parsePrice(spec.price) : null);
        if (p) return p;
      }
      for (const k of ["@graph", "offers", "mainEntity", "itemListElement"]) if (o[k]) stack.push(o[k]);
    }
  }
  // 2. Balises meta (Open Graph produit, microdonnées)
  const metas = page.match(/<meta\b[^>]*>/gi) ?? [];
  const found = new Map<string, string>();
  for (const tag of metas) {
    const key = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /content\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (key && content && !found.has(key)) found.set(key, content);
  }
  for (const [amount, currency] of [
    ["product:price:amount", "product:price:currency"],
    ["og:price:amount", "og:price:currency"],
    ["price", "pricecurrency"],
  ]) {
    if (found.has(amount) && euro(found.get(currency))) {
      const p = parsePrice(found.get(amount));
      if (p) return p;
    }
  }
  return null;
}
