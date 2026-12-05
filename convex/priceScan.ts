import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { findPrice } from "./pagePrice";
import { fetchPage } from "./previews";

/**
 * Rattrapage des prix : pour les envies qui ont un lien mais pas de prix, on
 * lit la page produit. `apply: false` ne fait que compter (rien n'est écrit) ;
 * `apply: true` remplit le prix, seulement s'il est toujours vide.
 * Lancé à la main depuis le build (variable PRICE_SCAN=dry|apply).
 */
type Candidate = { _id: Id<"wishes">; url: string };
type Report = { mode: string; sansPrix: number; trouvés: number; pasTrouvés: number; sites: Record<string, { trouvés: number; total: number }> };

export const candidates = internalQuery({
  args: {},
  handler: async (ctx): Promise<Candidate[]> => {
    const out: Candidate[] = [];
    for await (const w of ctx.db.query("wishes")) {
      if (w.url && w.price === undefined && !w.archived) out.push({ _id: w._id, url: w.url });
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

function site(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "?";
  }
}

export const scan = internalAction({
  args: { apply: v.boolean() },
  handler: async (ctx, { apply }): Promise<Report> => {
    const list: Candidate[] = await ctx.runQuery(internal.priceScan.candidates, {});
    const sites: Record<string, { trouvés: number; total: number }> = {};
    let found = 0;
    for (let i = 0; i < list.length; i += 8) {
      await Promise.all(
        list.slice(i, i + 8).map(async (w) => {
          const s = (sites[site(w.url)] ??= { trouvés: 0, total: 0 });
          s.total++;
          const page = await fetchPage(w.url, true);
          const price = page?.html ? findPrice(page.html) : null;
          if (price === null) return;
          s.trouvés++;
          found++;
          if (apply) await ctx.runMutation(internal.priceScan.setIfEmpty, { wishId: w._id, price });
        }),
      );
    }
    const report: Report = { mode: apply ? "écrit" : "bilan seul", sansPrix: list.length, trouvés: found, pasTrouvés: list.length - found, sites };
    console.log(JSON.stringify(report));
    return report;
  },
});
