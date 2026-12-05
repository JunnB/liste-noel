import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { findPrice } from "./pagePrice";
import { fetchPage } from "./previews";

/**
 * Rattrapage des prix : pour les envies qui ont un lien mais pas de prix, on
 * lit la page produit, puis, si le site bloque, Claude cherche le prix sur le
 * web (seulement si ANTHROPIC_API_KEY est défini). `apply: false` ne fait que
 * lire les pages et compter (rien n'est écrit, pas de recherche payante) ;
 * `apply: true` remplit les prix encore vides.
 * Lancé depuis le build (variable PRICE_SCAN=dry|apply).
 */
type Candidate = { _id: Id<"wishes">; url: string; title: string };
type Line = { title: string; site: string; prix: number | null; via: "page" | "web" | "-" };
type Report = { mode: string; withoutPrice: number; found: number; notFound: number; aiSearch: boolean; lines: Line[] };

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

/** Ce que Claude a besoin de savoir pour chercher le prix (null : rien à faire). */
export const forAi = internalQuery({
  args: { wishId: v.id("wishes") },
  handler: async (ctx, { wishId }): Promise<{ title: string; url?: string } | null> => {
    const w = await ctx.db.get("wishes", wishId);
    if (!w || w.price !== undefined || w.aiPriceTried || w.archived) return null;
    return { title: w.title, url: w.url };
  },
});

export const saveAiPrice = internalMutation({
  args: { wishId: v.id("wishes"), price: v.optional(v.number()) },
  handler: async (ctx, { wishId, price }) => {
    const w = await ctx.db.get("wishes", wishId);
    if (!w) return;
    await ctx.db.patch("wishes", wishId, { aiPriceTried: true, ...(price !== undefined && w.price === undefined ? { price } : {}) });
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
    const ai = apply && !!process.env.ANTHROPIC_API_KEY;
    const lines: Line[] = [];
    for (let i = 0; i < list.length; i += 6) {
      await Promise.all(
        list.slice(i, i + 6).map(async (w) => {
          const line: Line = { title: w.title, site: site(w.url), prix: null, via: "-" };
          lines.push(line);
          const page = await fetchPage(w.url, true);
          const fromPage = page?.html ? findPrice(page.html) : null;
          if (fromPage !== null) {
            Object.assign(line, { prix: fromPage, via: "page" });
            if (apply) await ctx.runMutation(internal.priceScan.setIfEmpty, { wishId: w._id, price: fromPage });
            return;
          }
          if (!ai) return;
          const fromWeb: number | null = await ctx.runAction(internal.aiPrice.findForWish, { wishId: w._id });
          if (fromWeb !== null) Object.assign(line, { prix: fromWeb, via: "web" });
        }),
      );
    }
    const found = lines.filter((l) => l.prix !== null).length;
    const report: Report = { mode: apply ? "applied" : "dry", withoutPrice: list.length, found, notFound: list.length - found, aiSearch: ai, lines };
    console.log(`Prix : ${found} trouvés sur ${list.length} (${apply ? "écrits" : "rien écrit"}${ai ? ", recherche web active" : ""})`);
    for (const l of lines) console.log(`  ${l.prix === null ? "—" : `${l.prix} €`.padEnd(10)} ${l.via.padEnd(4)} ${l.site} · ${l.title.slice(0, 70)}`);
    return report;
  },
});
