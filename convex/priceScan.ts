import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { findPrice } from "./pagePrice";
import { fetchPage } from "./previews";

/**
 * Rattrapage des prix des envies qui ont un lien mais pas de prix. Lancé
 * depuis le build (variable PRICE_SCAN=dry|apply) :
 * - la page produit est lue quand le site le permet ;
 * - `prices` (variable PRICE_SET, liste { title, price } relevée à la main
 *   sur le web) complète les sites qui bloquent, par nom exact d'envie.
 * `apply: false` ne fait que lister (avec les liens) ; `apply: true` remplit
 * les prix encore vides, sans jamais en écraser un.
 */
type Candidate = { _id: Id<"wishes">; url: string; title: string };
type Line = { title: string; url: string; prix: number | null; via: "page" | "liste" | "-" };
type Report = { mode: string; withoutPrice: number; found: number; notFound: number; lines: Line[] };

export const candidates = internalQuery({
  args: {},
  handler: async (ctx): Promise<Candidate[]> => {
    const out: Candidate[] = [];
    for await (const w of ctx.db.query("wishes")) {
      if (w.url && w.price === undefined && !w.archived) out.push({ _id: w._id, url: w.url, title: w.title });
    }
    return out;
  },
});

export const setIfEmpty = internalMutation({
  args: { wishId: v.id("wishes"), price: v.number() },
  handler: async (ctx, { wishId, price }) => {
    const w = await ctx.db.get("wishes", wishId);
    if (w && w.price === undefined) await ctx.db.patch("wishes", wishId, { price });
  },
});

export const scan = internalAction({
  args: { apply: v.boolean(), prices: v.optional(v.array(v.object({ title: v.string(), price: v.number() }))) },
  handler: async (ctx, { apply, prices = [] }): Promise<Report> => {
    const list: Candidate[] = await ctx.runQuery(internal.priceScan.candidates, {});
    const known = new Map(prices.filter((p) => p.price > 0 && p.price < 100000).map((p) => [p.title.trim(), Math.round(p.price * 100) / 100]));
    const lines: Line[] = [];
    for (let i = 0; i < list.length; i += 8) {
      await Promise.all(
        list.slice(i, i + 8).map(async (w) => {
          const line: Line = { title: w.title, url: w.url, prix: null, via: "-" };
          lines.push(line);
          const page = await fetchPage(w.url, true);
          const fromPage = page?.html ? findPrice(page.html) : null;
          // Nom exact, ou début d'un nom long (le bilan coupe les noms à 70 caractères).
          const title = w.title.trim();
          const fromList = known.get(title) ?? [...known].find(([t]) => t.length >= 40 && title.startsWith(t))?.[1] ?? null;
          const price = fromPage ?? fromList;
          if (price === null) return;
          Object.assign(line, { prix: price, via: fromPage !== null ? "page" : "liste" });
          if (apply) await ctx.runMutation(internal.priceScan.setIfEmpty, { wishId: w._id, price });
        }),
      );
    }
    const found = lines.filter((l) => l.prix !== null).length;
    console.log(`Prix : ${found} trouvés sur ${list.length} (${apply ? "écrits" : "rien écrit"})`);
    for (const l of lines) console.log(`  ${l.prix === null ? "—" : `${l.prix} €`} [${l.via}] ${l.title.slice(0, 70)} · ${l.url}`);
    return { mode: apply ? "applied" : "dry", withoutPrice: list.length, found, notFound: list.length - found, lines };
  },
});
