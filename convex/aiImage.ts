"use node";

// Les boutiques qui bloquent les robots (Smyths, Fnac…) : Claude cherche le
// même produit sur le web (site de la marque, autre revendeur) et rapporte
// l'adresse de sa photo. On vérifie ensuite que l'image existe vraiment.
// Ne tourne que si ANTHROPIC_API_KEY est défini dans les variables Convex.

import Anthropic from "@anthropic-ai/sdk";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalAction } from "./_generated/server";

const MODEL = process.env.AI_IMAGE_MODEL || "claude-opus-5-5";

const PROMPT = (title: string, url?: string) => `Trouve une photo produit pour ce cadeau de Noël, pour l'imprimer sur une liste d'enfant.

Nom : ${title}
${url ? `Lien d'origine (le site bloque souvent les robots, ne compte pas dessus) : ${url}` : "Pas de lien."}

Cherche le même produit exact (même référence, même modèle) sur le web : site officiel de la marque ou du fabricant en priorité, sinon un grand revendeur. Ouvre la page produit et relève l'adresse directe de l'image principale (og:image ou image produit en https, pas une miniature, pas un logo, pas une bannière).

Réponds uniquement par un objet JSON, sans texte autour :
{"image_url": "https://…" ou null, "page_url": "https://…" ou null, "produit": "nom du produit trouvé", "confiance": "haute" | "moyenne" | "faible"}
"confiance" vaut "haute" seulement si la référence ou le nom exact correspondent.`;

function pickJson(text: string): { image_url?: string | null; page_url?: string | null; confiance?: string } | null {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

async function imageOk(src: string): Promise<boolean> {
  try {
    const u = new URL(src);
    if (u.protocol !== "https:") return false;
    const res = await fetch(u, { signal: AbortSignal.timeout(8000) });
    const type = res.headers.get("content-type") ?? "";
    const size = (await res.arrayBuffer()).byteLength;
    return res.ok && type.startsWith("image/") && size >= 3000;
  } catch {
    return false;
  }
}

/** Demande à Claude ; renvoie une adresse d'image vérifiée, ou null. */
async function searchImage(title: string, url?: string): Promise<string | null> {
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
        { type: "web_search_20260318", name: "web_search", max_uses: 3, blocked_domains: ["smythstoys.com"] },
        { type: "web_fetch_20260318", name: "web_fetch", max_uses: 3, max_content_tokens: 20000 },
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
    if (!found?.image_url || found.confiance === "faible") return null;
    return (await imageOk(found.image_url)) ? found.image_url.slice(0, 2000) : null;
  }
  return null;
}

export const findForWish = internalAction({
  args: { wishId: v.id("wishes") },
  handler: async (ctx, { wishId }) => {
    if (!process.env.ANTHROPIC_API_KEY) return;
    const wish = await ctx.runQuery(internal.previews.wishForAi, { wishId });
    if (!wish) return;
    let image: string | null = null;
    try {
      image = await searchImage(wish.title, wish.url);
    } catch (e) {
      console.error("recherche d'image", e instanceof Error ? e.message : String(e));
    }
    await ctx.runMutation(internal.previews.saveAiImage, { wishId, image: image ?? undefined });
  },
});

/** Bouton « Chercher avec l'IA » : sur une envie que je tiens. */
export const searchNow = action({
  args: { wishId: v.id("wishes") },
  returns: v.union(v.literal("ok"), v.literal("introuvable"), v.literal("indisponible")),
  handler: async (ctx, { wishId }) => {
    if (!process.env.ANTHROPIC_API_KEY) return "indisponible";
    const wish = await ctx.runQuery(internal.previews.wishForAiByUser, { wishId });
    let image: string | null = null;
    try {
      image = await searchImage(wish.title, wish.url);
    } catch (e) {
      console.error("recherche d'image", e instanceof Error ? e.message : String(e));
    }
    if (!image) return "introuvable";
    await ctx.runMutation(internal.previews.saveAiImage, { wishId, image, force: true });
    return "ok";
  },
});
