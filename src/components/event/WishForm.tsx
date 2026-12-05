"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { parseAmount } from "@/lib/format";

export type WishInput = { title: string; url?: string; price?: number; note?: string; favorite?: boolean };

export function WishForm({
  initial,
  submitLabel,
  onSubmit,
  showFavorite = true,
}: {
  initial?: Partial<WishInput>;
  submitLabel: string;
  onSubmit: (w: WishInput) => Promise<boolean>;
  showFavorite?: boolean;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [price, setPrice] = useState(initial?.price !== undefined ? String(initial.price).replace(".", ",") : "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [favorite, setFavorite] = useState(initial?.favorite ?? false);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const ok = await onSubmit({
          title,
          url: url || undefined,
          price: parseAmount(price),
          note: note || undefined,
          favorite,
        });
        setBusy(false);
        if (ok && !initial) {
          setTitle("");
          setUrl("");
          setPrice("");
          setNote("");
          setFavorite(false);
        }
      }}
    >
      <label className="field">
        <span>L’envie</span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Un pull en laine, taille M" required maxLength={120} autoFocus />
      </label>
      <label className="field">
        <span>
          Lien <span className="font-normal text-muted">(facultatif)</span>
        </span>
        <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" inputMode="url" autoComplete="off" />
        {!initial && (
          <span className="text-xs font-normal text-muted">
            Sur téléphone, ajoute l’app à l’écran d’accueil : le bouton « Partager » d’un site l’envoie ici directement.{" "}
            <Link href="/guide?chapitre=site" className="font-semibold text-ink underline underline-offset-2">
              Voir comment
            </Link>
          </span>
        )}
      </label>
      <div className="grid grid-cols-[1fr_auto] gap-4">
        <label className="field">
          <span>
            Prix indicatif <span className="font-normal text-muted">(facultatif)</span>
          </span>
          <div className="relative">
            <input className="input pr-9" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="35" />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden>
              €
            </span>
          </div>
        </label>
        {showFavorite && (
          <div className="field">
            <span id="fav-label">Coup de cœur</span>
            <button
              type="button"
              aria-labelledby="fav-label"
              aria-pressed={favorite}
              onClick={() => setFavorite((f) => !f)}
              className={`grid h-12 w-12 place-items-center rounded-[14px] border-[1.5px] transition-colors ${favorite ? "border-red bg-red-soft text-red" : "border-[var(--line)] bg-snow text-muted hover:text-ink"}`}
            >
              <Heart size={20} className={favorite ? "fill-red" : ""} />
            </button>
          </div>
        )}
      </div>
      <label className="field">
        <span>
          Précisions <span className="font-normal text-muted">(couleur, taille, où le trouver…)</span>
        </span>
        <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} />
      </label>
      <button className="btn btn-primary h-13 text-base" disabled={busy || !title.trim()}>
        {submitLabel}
      </button>
    </form>
  );
}
