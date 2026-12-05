"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, Camera, EyeOff, Gift, ImagePlus, Link2, Printer, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { errorMessage } from "@/lib/format";
import { PageLoader } from "../RequireAuth";
import { Sheet } from "../Sheet";
import { TopBar } from "../TopBar";
import { useToast } from "../Toast";
import { AskAi } from "./AskAi";
import { DoodleSvg, Squiggle, StickerSvg } from "./drawings";
import { paginate } from "./layout";
import { shrinkImage } from "./photo";
import { hash, messyGrid, scrapLook, sheetDoodles } from "./scrap";
import { useCutout } from "./useCutout";

type Wish = { _id: Id<"wishes">; title: string; image?: string; manualImage: boolean; url?: string; favorite?: boolean };

/**
 * Planches A4 à imprimer avec les jouets d'une liste, pour glisser dans
 * l'enveloppe avec la lettre au Père Noël. « Imprimer » permet aussi
 * d'enregistrer en PDF.
 */
export function CollageView({ eventId }: { eventId: Id<"events"> }) {
  const params = useSearchParams();
  const ownerId = (params.get("liste") ?? undefined) as Id<"users"> | undefined;
  const wishes = useQuery(api.wishes.myList, { eventId, ownerId });
  const destinations = useQuery(api.wishes.destinations);
  const owner = destinations?.find((d) => d._id === eventId)?.lists.find((l) => (ownerId ? l._id === ownerId : l.isMe));

  const hiddenKey = `collage:masques:${eventId}:${ownerId ?? "moi"}`;
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    try {
      setHidden(JSON.parse(localStorage.getItem(hiddenKey) ?? "[]"));
    } catch {}
  }, [hiddenKey]);
  const toggleHidden = (id: string) => {
    setHidden((prev) => {
      const next = prev.includes(id) ? prev.filter((h) => h !== id) : [...prev, id];
      try {
        localStorage.setItem(hiddenKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const [heading, setHeading] = useState<string | null>(null);
  const [names, setNames] = useState(false);
  useEffect(() => {
    try {
      setNames(localStorage.getItem("collage:noms") === "1");
    } catch {}
  }, []);
  const toggleNames = (on: boolean) => {
    setNames(on);
    try {
      localStorage.setItem("collage:noms", on ? "1" : "0");
    } catch {}
  };
  const [editing, setEditing] = useState<Wish | null>(null);

  const shown = useMemo(() => (wishes ?? []).filter((w) => !hidden.includes(w._id)), [wishes, hidden]);
  const pages = useMemo(() => paginate(shown, (w) => !!w.favorite), [shown]);

  if (wishes === undefined || destinations === undefined) {
    return (
      <>
        <TopBar />
        <PageLoader />
      </>
    );
  }
  if (wishes === null || !owner) {
    return (
      <>
        <TopBar />
        <main id="contenu" className="mx-auto max-w-xl px-4 pt-10">
          <p>Cette liste n’est pas accessible.</p>
        </main>
      </>
    );
  }

  const title = heading ?? (owner.isMe ? "Ma liste pour le Père Noël" : `La liste de ${owner.name}`);
  const missing = shown.filter((w) => !w.image).length;
  const backHref = owner.isMe ? `/noel/${eventId}` : `/noel/${eventId}?liste=${owner._id}`;
  const current = editing ? (wishes.find((w) => w._id === editing._id) ?? editing) : null;

  return (
    <>
      <div className="print:hidden">
        <TopBar />
      </div>
      <main id="contenu" className="mx-auto w-full max-w-3xl px-4 pb-24 pt-6 sm:px-6 print:m-0 print:max-w-none print:p-0">
        <div className="print:hidden">
          <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            <ArrowLeft size={15} aria-hidden /> Retour à la liste
          </Link>
          <h1 className="display-lg mt-3">
            Le collage <em>à imprimer</em>
          </h1>
          <p className="mt-2 text-muted">
            {shown.length} jouet{shown.length > 1 ? "s" : ""} sur {pages.length} feuille{pages.length > 1 ? "s" : ""} A4. Les jouets sont découpés automatiquement. Touche-en un pour changer sa photo ou le retirer du collage.
          </p>

          <label className="field mt-6">
            <span>Titre en haut de la première feuille</span>
            <input className="input" value={title} onChange={(e) => setHeading(e.target.value)} maxLength={60} />
          </label>

          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={names} onChange={(e) => toggleNames(e.target.checked)} className="size-4 accent-[var(--color-red)]" />
            Écrire le nom sous chaque jouet
          </label>

          {missing > 0 && (
            <p className="mt-4 rounded-[18px] bg-red-soft/60 p-4 text-sm">
              <strong>
                {missing} jouet{missing > 1 ? "s" : ""} sans image.
              </strong>{" "}
              Certains sites (Smyths, Fnac…) empêchent de récupérer leurs photos. Fais-les chercher par Claude ou Grok ci-dessous, ou touche un jouet pour envoyer une capture d’écran.
            </p>
          )}
          {missing > 0 && <AskAi missing={shown.filter((w) => !w.image)} />}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary" onClick={() => window.print()} disabled={shown.length === 0}>
              <Printer size={18} aria-hidden /> Imprimer ou enregistrer en PDF
            </button>
            <span className="text-xs text-muted">Sur téléphone : Imprimer, puis « Enregistrer au format PDF ».</span>
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="mt-10 text-muted print:hidden">Rien à imprimer pour l’instant.</p>
        ) : (
          <div className="mt-8 grid gap-6 print:mt-0 print:block">
            {pages.map((page, i) => {
              const messy = messyGrid(`${eventId}:${i}`, page.items.map((w) => !!w.favorite), page.grid.cols, page.grid.rows);
              return (
                <section key={i} className="collage-sheet" data-small={page.grid.cols * page.grid.rows > 6 ? "" : undefined} aria-label={`Feuille ${i + 1}`}>
                  {sheetDoodles(`${eventId}:${i}`, i === 0).map((d, k) => (
                    <span
                      key={k}
                      className={`collage-doodle ink-${d.color}`}
                      style={{ "--x": `${d.x}%`, "--y": `${d.y}%`, "--size": `${d.size}cqw`, "--rot": `${d.rot}deg` } as CSSProperties}
                    >
                      <DoodleSvg kind={d.kind} />
                    </span>
                  ))}
                  {i === 0 && (
                    <header className="collage-head">
                      <h2>
                        {title.split(/\s+/).filter(Boolean).map((word, k) => (
                          <span key={k}>{word}</span>
                        ))}
                      </h2>
                      <Squiggle />
                    </header>
                  )}
                  <div className="collage-grid" style={{ gridTemplateColumns: messy.columns, gridTemplateRows: messy.rows, gridAutoFlow: "dense" }}>
                    {page.items.map((w, k) => (
                      <Tile
                        key={w._id}
                        wish={w}
                        index={k}
                        names={names}
                        span={messy.span(k)}
                        onOpen={() => setEditing(w)}
                      />
                    ))}
                  </div>
                  {pages.length > 1 && (
                    <footer className="collage-foot">
                      {i + 1} / {pages.length}
                    </footer>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {hidden.length > 0 && (
          <div className="mt-8 print:hidden">
            <p className="text-sm font-semibold">Retirés du collage</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {wishes
                .filter((w) => hidden.includes(w._id))
                .map((w) => (
                  <button key={w._id} type="button" className="btn btn-ghost btn-sm" onClick={() => toggleHidden(w._id)}>
                    <RotateCcw size={14} aria-hidden /> {w.title}
                  </button>
                ))}
            </div>
          </div>
        )}
      </main>

      <Sheet open={current !== null} onClose={() => setEditing(null)} title={current?.title ?? ""}>
        {current && <PhotoEditor wish={current} onHide={() => (toggleHidden(current._id), setEditing(null))} onDone={() => setEditing(null)} />}
      </Sheet>
    </>
  );
}

function PhotoEditor({ wish, onHide, onDone }: { wish: Wish; onHide: () => void; onDone: () => void }) {
  const uploadUrl = useMutation(api.wishes.photoUploadUrl);
  const setPhoto = useMutation(api.wishes.setPhoto);
  const setImageUrl = useMutation(api.wishes.setImageUrl);
  const resetImage = useMutation(api.wishes.resetImage);
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      toast(done);
      onDone();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const upload = (file: File) =>
    run(async () => {
      const blob = await shrinkImage(file);
      const res = await fetch(await uploadUrl(), { method: "POST", headers: { "Content-Type": blob.type || "image/jpeg" }, body: blob });
      if (!res.ok) throw new Error("L’envoi de la photo a échoué.");
      const { storageId } = await res.json();
      await setPhoto({ wishId: wish._id, storageId });
    }, "Photo ajoutée");

  return (
    <div className="grid gap-4">
      {wish.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={wish.image} alt="" referrerPolicy="no-referrer" className="mx-auto max-h-48 rounded-2xl bg-white object-contain" />
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void upload(f);
        }}
      />
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>
        <Camera size={18} aria-hidden /> {busy ? "Envoi…" : "Prendre ou choisir une photo"}
      </button>
      <p className="text-xs text-muted">
        Astuce : sur le site du magasin, fais une capture d’écran de la page du jouet, puis choisis-la ici.
      </p>
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (link.trim()) void run(() => setImageUrl({ wishId: wish._id, url: link.trim() }), "Image mise à jour");
        }}
      >
        <label className="field">
          <span className="flex items-center gap-1">
            <Link2 size={14} aria-hidden /> Ou l’adresse d’une image
          </span>
          <div className="flex gap-2">
            <input className="input flex-1" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…jpg" inputMode="url" autoComplete="off" />
            <button type="submit" className="btn btn-ghost" disabled={busy || !link.trim()}>
              <ImagePlus size={18} aria-label="Utiliser" />
            </button>
          </div>
        </label>
        <span className="text-xs text-muted">Appui long sur une image dans le navigateur, puis « Copier l’adresse de l’image ».</span>
      </form>
      <div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
        {wish.manualImage && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => resetImage({ wishId: wish._id }), "Image automatique remise")}>
            <RotateCcw size={15} aria-hidden /> Image automatique
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={onHide}>
          <EyeOff size={15} aria-hidden /> Retirer du collage
        </button>
      </div>
    </div>
  );
}

function Tile({ wish: w, index, names, span, onOpen }: { wish: Wish; index: number; names: boolean; span: "col" | "row" | null; onOpen: () => void }) {
  const look = scrapLook(w._id, index);
  const cut = useCutout(w.image, hash(w._id));
  const [ratio, setRatio] = useState(1);
  return (
    <button
      type="button"
      className="collage-tile"
      style={span === "col" ? { gridColumn: "span 2" } : span === "row" ? { gridRow: "span 2" } : undefined}
      onClick={onOpen}
      aria-label={`Photo de « ${w.title} »`}
    >
      <span className="collage-frame">
        <span
          className="collage-glued"
          style={{ "--tilt": `${look.tilt}deg`, "--dx": `${look.dx}%`, "--dy": `${look.dy}%`, "--cut": look.cut, "--ar": w.image ? ratio : 1, "--scale": w.favorite ? 1 : span ? Math.max(0.88, look.scale) : look.scale } as CSSProperties}
        >
          {w.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cut ?? w.image}
              alt=""
              referrerPolicy="no-referrer"
              className={cut ? undefined : "collage-raw"}
              data-cut={cut ? "" : undefined}
              style={cut === undefined ? { opacity: 0.35 } : undefined}
              onLoad={(e) => {
                const { naturalWidth: nw, naturalHeight: nh } = e.currentTarget;
                if (nw && nh) setRatio(Math.min(3, Math.max(1 / 3, nw / nh)));
              }}
            />
          ) : (
            <span className="collage-empty">
              <Gift aria-hidden />
              <span className="print:hidden">Ajouter une photo</span>
            </span>
          )}
          {look.tape && (
            <span className={`collage-tape tape-${look.tape.color}`} style={{ "--angle": `${look.tape.angle}deg`, "--left": `${look.tape.left}%` } as CSSProperties} />
          )}
          {look.sticker && (
            <span className={`collage-sticker ink-${look.sticker.color}`} data-corner={look.sticker.corner}>
              <StickerSvg kind={look.sticker.kind} />
            </span>
          )}
        </span>
      </span>
      {names && <span className={`collage-title ink-${look.ink}`}>{w.title}</span>}
    </button>
  );
}
