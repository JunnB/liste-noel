"use client";

import { useMutation } from "convex/react";
import { Check, Layers, Pencil, Share2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { domainOf, errorMessage, money, parseAmount } from "@/lib/format";
import { sharedLink, sharedTitle, wishName } from "@/lib/share";
import { PageLoader } from "./RequireAuth";
import { TopBar } from "./TopBar";
import { useToast } from "./Toast";
import {
  addArgs,
  ListPicker,
  listHref,
  listLabel,
  NoEvent,
  rememberDestination,
  rememberedDestination,
  useDestinations,
  type Destination,
} from "./share/ListPicker";

const DONE_KEY = "partage:fait";

type Done = { key: string; wishId: Id<"wishes">; eventId: string; ownerId: string; title: string };

function readDone(): Done | null {
  try {
    return JSON.parse(sessionStorage.getItem(DONE_KEY) ?? "null");
  } catch {
    return null;
  }
}

function writeDone(d: Done | null) {
  try {
    if (d) sessionStorage.setItem(DONE_KEY, JSON.stringify(d));
    else sessionStorage.removeItem(DONE_KEY);
  } catch {}
}

/**
 * Arrivée depuis le bouton « Partager » du téléphone (ou un lien
 * /partager?url=…). Si on sait déjà sur quelle liste ranger, c'est ajouté
 * tout de suite : il ne reste qu'à revenir au site et partager le suivant.
 */
export function ShareView() {
  const params = useSearchParams();
  const toast = useToast();
  const destinations = useDestinations();
  const add = useMutation(api.wishes.add);
  const quickEdit = useMutation(api.wishes.quickEdit);
  const remove = useMutation(api.wishes.remove);

  const key = params.toString();
  const initial = useMemo(() => {
    const url = sharedLink(params.get("url"), params.get("text"));
    const name = wishName(sharedTitle(params.get("title"), params.get("text"), url), url);
    return { url, ...name };
  }, [params]);

  const [phase, setPhase] = useState<"start" | "adding" | "done" | "pick">("start");
  const [dest, setDest] = useState<Destination | null>(null);
  const [title, setTitle] = useState(initial.title);
  const [done, setDone] = useState<Done | null>(null);
  const started = useRef("");

  const save = useCallback(
    async (d: Destination, name: string, guessed: boolean) => {
      setPhase("adding");
      try {
        const wishId = await add({ ...addArgs(d), title: name, url: initial.url, autoTitle: guessed });
        rememberDestination(d);
        const record = { key, wishId, eventId: d.event._id, ownerId: d.owner._id, title: name };
        writeDone(record);
        setDest(d);
        setDone(record);
        setPhase("done");
      } catch (e) {
        toast(errorMessage(e), "error");
        setPhase("pick");
      }
    },
    [add, initial.url, key, toast],
  );

  // Un nouveau partage arrive (ou la page s'ouvre) : ajout direct si possible.
  useEffect(() => {
    if (!destinations || started.current === key) return;
    started.current = key;
    setTitle(initial.title);
    const previous = readDone();
    if (previous?.key === key) {
      const event = destinations.find((d) => d._id === previous.eventId);
      const owner = event?.lists.find((l) => l._id === previous.ownerId);
      if (event && owner) {
        setDest({ event, owner });
        setDone(previous);
        setPhase("done");
        return;
      }
    }
    const remembered = rememberedDestination(destinations);
    if (remembered && initial.title) {
      void save(remembered, initial.title, initial.guessed);
    } else {
      setPhase("pick");
    }
  }, [destinations, key, initial, save]);

  if (destinations === undefined || destinations === null || phase === "start") {
    return (
      <>
        <TopBar />
        <PageLoader />
      </>
    );
  }

  const undo = async (thenPick: boolean) => {
    if (!done) return;
    try {
      await remove({ wishId: done.wishId });
      writeDone(null);
      setTitle(done.title);
      setDone(null);
      setPhase("pick");
      if (!thenPick) toast("C’est retiré");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <>
      <TopBar />
      <main id="contenu" className="mx-auto w-full max-w-xl px-4 pb-24 pt-6 sm:px-6">
        {destinations.length === 0 ? (
          <NoEvent />
        ) : phase === "done" && done && dest ? (
          <DoneCard
            done={done}
            dest={dest}
            showEvent={destinations.length > 1}
            onRename={async (t) => {
              try {
                await quickEdit({ wishId: done.wishId, title: t });
                const record = { ...done, title: t };
                writeDone(record);
                setDone(record);
                return true;
              } catch (e) {
                toast(errorMessage(e), "error");
                return false;
              }
            }}
            onPrice={async (price) => {
              try {
                await quickEdit({ wishId: done.wishId, price });
                toast("Prix ajouté");
                return true;
              } catch (e) {
                toast(errorMessage(e), "error");
                return false;
              }
            }}
            onUndo={() => undo(false)}
            onMove={() => undo(true)}
          />
        ) : (
          <>
            <p className="eyebrow flex items-center gap-2 text-muted">
              <Share2 size={14} aria-hidden /> {initial.url ? `Depuis ${domainOf(initial.url)}` : "Nouvelle envie"}
            </p>
            <h1 className="display-lg mt-2">
              Ajouter à <em>une liste</em>
            </h1>
            <form
              className="mt-8 grid gap-6"
              onSubmit={(e) => {
                e.preventDefault();
                if (dest && title.trim()) void save(dest, title.trim(), title === initial.title && initial.guessed);
              }}
            >
              <ListPicker destinations={destinations} value={dest} onChange={setDest} />
              <label className="field">
                <span>L’envie</span>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Un pull en laine, taille M" required maxLength={120} />
              </label>
              <button type="submit" className="btn btn-primary" disabled={!dest || !title.trim() || phase === "adding"}>
                {phase === "adding" ? "Ajout…" : dest ? `Ajouter à ${listLabel(dest)}` : "Ajouter"}
              </button>
              <p className="text-sm text-muted">Ensuite, chaque partage ira directement sur cette liste, sans repasser par ici.</p>
            </form>
            <BulkLink />
          </>
        )}
      </main>
    </>
  );
}

function DoneCard({
  done,
  dest,
  showEvent,
  onRename,
  onPrice,
  onUndo,
  onMove,
}: {
  done: Done;
  dest: Destination;
  showEvent: boolean;
  onRename: (t: string) => Promise<boolean>;
  onPrice: (price: number) => Promise<boolean>;
  onUndo: () => void;
  onMove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(done.title);
  const [price, setPrice] = useState("");
  const [priceSaved, setPriceSaved] = useState(false);
  return (
    <>
      <div className="mt-6 grid place-items-center text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-ink text-snow" aria-hidden>
          <Check size={30} strokeWidth={2.5} />
        </span>
        <h1 className="display-lg mt-5" aria-live="polite">
          Ajouté à <em>{listLabel(dest)}</em>
        </h1>
        {showEvent && <p className="mt-1 text-sm text-muted">{dest.event.title}</p>}
      </div>

      <div className="mt-8 rounded-[24px] bg-card p-5 shadow-[0_0_0_1px_var(--line)]">
        {editing ? (
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (draft.trim() && (await onRename(draft.trim()))) setEditing(false);
            }}
          >
            <input className="input flex-1" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={120} autoFocus aria-label="Nom de l’envie" />
            <button type="submit" className="btn btn-primary">
              OK
            </button>
          </form>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold leading-snug">{done.title}</p>
            <button type="button" className="btn btn-icon btn-sm text-ink/50 hover:text-ink" onClick={() => setEditing(true)} aria-label="Renommer">
              <Pencil size={16} />
            </button>
          </div>
        )}
        {priceSaved ? (
          <p className="mt-3 text-sm text-muted">Prix : {money(parseAmount(price))}</p>
        ) : (
          <form
            className="mt-3 flex items-center gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const p = parseAmount(price);
              if (p && (await onPrice(p))) setPriceSaved(true);
            }}
          >
            <div className="relative flex-1">
              <input className="input pr-9" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="Prix (facultatif)" aria-label="Prix" />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden>
                €
              </span>
            </div>
            <button type="submit" className="btn btn-ghost btn-sm" disabled={!parseAmount(price)}>
              Ajouter le prix
            </button>
          </form>
        )}
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onMove}>
            Pas la bonne liste ?
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onUndo}>
            <Undo2 size={15} aria-hidden /> Annuler
          </button>
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        Reviens sur le site et partage l’article suivant : il arrivera directement sur {listLabel(dest)}.
      </p>
      <div className="mt-6 grid gap-3">
        <Link href={listHref(dest)} className="btn btn-primary">
          Voir {listLabel(dest)}
        </Link>
      </div>
      <BulkLink />
    </>
  );
}

function BulkLink() {
  return (
    <Link href="/partager/plusieurs" className="mt-8 flex items-center gap-3 rounded-[20px] p-4 text-sm shadow-[0_0_0_1px_var(--line)] hover:shadow-[0_0_0_1.5px_var(--line-strong)]">
      <Layers size={18} aria-hidden className="shrink-0 text-muted" />
      <span>
        <span className="font-semibold">Plusieurs articles ?</span> <span className="text-muted">Copie leurs liens au fil de ta visite et colle-les tous d’un coup.</span>
      </span>
    </Link>
  );
}
