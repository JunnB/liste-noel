"use node";

// Les boutiques qui bloquent les robots (Smyths, Amazon…) : Claude cherche le
// même produit sur le web et rapporte son prix. On ne garde que les réponses
// sûres (même référence). Ne tourne que si ANTHROPIC_API_KEY est défini dans
// les variables Convex.

import Anthropic from "@anthropic-ai/sdk";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";

const MODEL = process.env.AI_PRICE_MODEL || "claude-sonnet-5-5";

const PROMPT = (title: string, url?: string) => `Trouve le prix actuel en euros de ce produit, pour une liste de cadeaux de Noël en France.

Nom : ${title}
${url ? `Lien d'origine : ${url}` : "Pas de lien."}

Cherche le même produit exact (même référence, même modèle, même taille ou contenance) sur le web. Si le lien vient d'une boutique, le prix de cette boutique compte en priorité (les résultats de recherche l'affichent souvent) ; sinon prends le prix courant d'un grand revendeur français ou le prix conseillé de la marque. Ignore les occasions, les lots et les prix barrés.

Réponds uniquement par un objet JSON, sans texte autour :
{"prix": 24.99 ou null, "source": "https://…" ou null, "produit": "nom du produit trouvé", "confiance": "haute" | "moyenne" | "faible"}
"confiance" vaut "haute" seulement si le nom exact ou la référence correspondent.`;

function pickJson(text: string): { prix?: number | string | null; confiance?: string } | null {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

/** Demande à Claude ; renvoie un prix sûr, ou null. */
async function searchPrice(title: string, url?: string): Promise<number | null> {
  const client = new Anthropic();
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: "user", content: PROMPT(title, url) }];
  for (let turn = 0; turn < 4; turn++) {
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      tools: [
        { type: "web_search_20260318", name: "web_search", max_uses: 4 },
        { type: "web_fetch_20260318", name: "web_fetch", max_uses: 2, max_content_tokens: 20000 },
      ],
      messages,
    });
    if (res.stop_reason === "refusal") return null;
    if (res.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: res.content });
      continue;
    }
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const found = pickJson(text);
    if (!found || found.confiance !== "haute") return null;
    const n = typeof found.prix === "string" ? Number(found.prix.replace(",", ".")) : found.prix;
    if (typeof n !== "number" || !Number.isFinite(n) || n <= 0 || n > 100000) return null;
    return Math.round(n * 100) / 100;
  }
  return null;
}

/** Cherche et enregistre le prix d'une envie (une seule fois par envie). */
export const findForWish = internalAction({
  args: { wishId: v.id("wishes"), apply: v.optional(v.boolean()) },
  handler: async (ctx, { wishId, apply = true }): Promise<number | null> => {
    if (!process.env.ANTHROPIC_API_KEY) return null;
    const wish: { title: string; url?: string } | null = await ctx.runQuery(internal.priceScan.forAi, { wishId });
    if (!wish) return null;
    let price: number | null = null;
    try {
      price = await searchPrice(wish.title, wish.url);
    } catch (e) {
      console.error("recherche de prix", e instanceof Error ? e.message : String(e));
      return null;
    }
    if (apply) await ctx.runMutation(internal.priceScan.saveAiPrice, { wishId, price: price ?? undefined });
    return price;
  },
});
