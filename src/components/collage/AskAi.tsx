"use client";

import { useMutation } from "convex/react";
import { ClipboardCopy, Sparkles } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { errorMessage } from "@/lib/format";
import { useToast } from "../Toast";
import { buildPrompt, parseAnswer } from "./ai";

type Item = { _id: Id<"wishes">; title: string; url?: string };

function loads(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    const timer = setTimeout(() => resolve(false), 10000);
    img.onload = () => (clearTimeout(timer), resolve(img.naturalWidth >= 80));
    img.onerror = () => (clearTimeout(timer), resolve(false));
    img.src = src;
  });
}

export function AskAi({ missing }: { missing: Item[] }) {
  const setImageUrl = useMutation(api.wishes.setImageUrl);
  const toast = useToast();
  // La numérotation de la demande envoyée, pour ranger la réponse au bon endroit.
  const [asked, setAsked] = useState<Item[] | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);

  const items = asked ?? missing;
  const prompt = buildPrompt(items);

  const copy = async () => {
    setAsked(missing);
    try {
      await navigator.clipboard.writeText(buildPrompt(missing));
      toast("Demande copiée : colle-la dans Claude ou Grok");
    } catch {
      toast("Copie impossible : sélectionne le texte à la main", "error");
    }
  };

  const apply = async () => {
    const found = parseAnswer(answer);
    if (found.size === 0) {
      toast("Je ne trouve pas de liens « 1. https://… » dans la réponse", "error");
      return;
    }
    setBusy(true);
    let ok = 0;
    let bad = 0;
    for (const [n, url] of found) {
      const wish = items[n - 1];
      if (!wish) continue;
      if (!(await loads(url))) {
        bad++;
        continue;
      }
      try {
        await setImageUrl({ wishId: wish._id, url });
        ok++;
      } catch (e) {
        bad++;
        console.warn(errorMessage(e));
      }
    }
    setBusy(false);
    setAnswer("");
    setAsked(null);
    toast(
      `${ok} image${ok > 1 ? "s" : ""} ajoutée${ok > 1 ? "s" : ""}${bad ? `, ${bad} lien${bad > 1 ? "s" : ""} qui ne s’ouvre${bad > 1 ? "nt" : ""} pas sur une image` : ""}`,
      ok ? undefined : "error",
    );
  };

  return (
    <details className="mt-4 rounded-[18px] bg-card p-4 shadow-[0_0_0_1px_var(--line)]" open>
      <summary className="flex cursor-pointer items-center gap-2 font-semibold">
        <Sparkles size={16} aria-hidden /> Faire chercher les images par Claude ou Grok
      </summary>
      <ol className="mt-3 grid gap-3 text-sm">
        <li>
          <p>1. Copie la demande (elle liste les {missing.length} jouets sans image) et colle-la dans ton appli Claude ou Grok.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={copy}>
              <ClipboardCopy size={15} aria-hidden /> Copier la demande
            </button>
            <a className="btn btn-ghost btn-sm" href={`https://claude.ai/new?q=${encodeURIComponent(prompt)}`} target="_blank" rel="noreferrer" onClick={() => setAsked(missing)}>
              Ouvrir dans Claude
            </a>
            <a className="btn btn-ghost btn-sm" href={`https://grok.com/?q=${encodeURIComponent(prompt)}`} target="_blank" rel="noreferrer" onClick={() => setAsked(missing)}>
              Ouvrir dans Grok
            </a>
          </div>
        </li>
        <li>
          <label className="field">
            <span className="font-normal">2. Copie sa réponse et colle-la ici.</span>
            <textarea className="input min-h-[6rem] py-3" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={"1. https://…jpg\n2. https://…png"} />
          </label>
          <button type="button" className="btn btn-primary btn-sm mt-2" disabled={busy || !answer.trim()} onClick={apply}>
            {busy ? "Vérification des images…" : "Ranger les images"}
          </button>
        </li>
      </ol>
    </details>
  );
}
