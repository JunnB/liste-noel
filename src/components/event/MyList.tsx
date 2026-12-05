"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowUpRight, EyeOff, Heart, Layers, Pencil, Plus, Printer, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { domainOf, errorMessage, money } from "@/lib/format";
import { Sheet } from "../Sheet";
import { useToast } from "../Toast";
import { WishThumb } from "../WishThumb";
import { WishForm, type WishInput } from "./WishForm";

export function MyList({
  eventId,
  alone,
  onInvite,
  child,
}: {
  eventId: Id<"events">;
  alone: boolean;
  onInvite: () => void;
  /** Liste d'un enfant tenue par moi. */
  child?: { _id: Id<"users">; name: string };
}) {
  const wishes = useQuery(api.wishes.myList, { eventId, ownerId: child?._id });
  const add = useMutation(api.wishes.add);
  const update = useMutation(api.wishes.update);
  const remove = useMutation(api.wishes.remove);
  const toggleFavorite = useMutation(api.wishes.toggleFavorite);
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<NonNullable<typeof wishes>[number] | null>(null);
  const [deleting, setDeleting] = useState<NonNullable<typeof wishes>[number] | null>(null);

  const submitNew = async (w: WishInput) => {
    try {
      await add(child ? { eventId, ownerId: child._id, surprise: false, ...w } : { eventId, ...w });
      toast(child ? `Ajouté à la liste de ${child.name}` : "Ajouté à ta liste");
      setAdding(false);
      return true;
    } catch (e) {
      toast(errorMessage(e), "error");
      return false;
    }
  };

  const bulkHref = `/partager/plusieurs?noel=${eventId}${child ? `&liste=${child._id}` : ""}`;

  if (wishes === undefined) return <ListSkeleton />;
  if (wishes === null) return null;

  return (
    <section aria-labelledby="ma-liste">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="ma-liste" className="text-4xl">
            {child ? (
              <>
                La liste de <em>{child.name}</em>
              </>
            ) : (
              "Ma liste"
            )}
          </h2>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted">
            <EyeOff size={14} aria-hidden />{" "}
            {child ? `Tu la tiens pour ${child.name}. Ce qui est réservé se voit dans l’onglet Offrir.` : "Tu ne verras jamais ce qui est réservé. Promis."}
          </p>
        </div>
        {wishes.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Link href={bulkHref} className="btn btn-ghost" data-tour="bulk-links">
              <Layers size={18} aria-hidden /> Coller plusieurs liens
            </Link>
            <Link href={`/noel/${eventId}/collage${child ? `?liste=${child._id}` : ""}`} className="btn btn-ghost">
              <Printer size={18} aria-hidden /> Collage à imprimer
            </Link>
            <button type="button" className="btn btn-primary" data-tour="add-wish" onClick={() => setAdding(true)}>
              <Plus size={18} aria-hidden /> Ajouter une envie
            </button>
          </div>
        )}
      </div>

      {wishes.length === 0 ? (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setAdding(true)}
            data-tour="add-wish"
            className="group flex min-h-56 flex-col justify-between rounded-[28px] border-2 border-dashed border-[var(--line-strong)] p-7 text-left transition-colors hover:border-red hover:bg-red-soft/40"
          >
            <span className="grid h-12 w-12 place-items-center rounded-full bg-red text-snow transition-transform duration-500 group-hover:rotate-90">
              <Plus aria-hidden />
            </span>
            <span>
              <span className="block font-display text-3xl">{child ? `Écris sa première envie` : "Écris ta première envie"}</span>
              <span className="mt-1 block text-muted">
                {child ? "Un jouet, un livre, une sortie : ce qui lui ferait plaisir." : "Un livre, une expérience, des chaussettes : tout compte."}
              </span>
            </span>
          </button>
          <Link
            href={bulkHref}
            data-tour="bulk-links"
            className="card group flex min-h-56 flex-col justify-between p-7 text-left"
          >
            <span className="grid h-12 w-12 place-items-center rounded-full bg-ink text-snow">
              <Layers aria-hidden size={20} />
            </span>
            <span>
              <span className="block font-display text-3xl">Coller plusieurs liens</span>
              <span className="mt-1 block text-muted">Copie les liens au fil de ta visite sur un site, puis colle-les tous d’un coup.</span>
            </span>
          </Link>
          {alone && !child && (
            <button
              type="button"
              onClick={onInvite}
              className="card group flex min-h-56 flex-col justify-between p-7 text-left"
            >
              <span className="grid h-12 w-12 place-items-center rounded-full bg-ink text-snow">
                <UserPlus aria-hidden size={20} />
              </span>
              <span>
                <span className="block font-display text-3xl">Invite ta famille</span>
                <span className="mt-1 block text-muted">Un lien à envoyer sur le groupe, et c’est parti.</span>
              </span>
            </button>
          )}
        </div>
      ) : (
        <ol className="mt-8 grid gap-3">
          <AnimatePresence initial={false}>
            {wishes.map((w, i) => (
              <motion.li
                key={w._id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -30, transition: { duration: 0.25 } }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="card group flex items-start gap-4 p-5 sm:items-center sm:p-6"
              >
                <span className="tabular mt-1 w-7 shrink-0 font-mono text-xs text-muted sm:mt-0">{String(i + 1).padStart(2, "0")}</span>
                {w.image && <WishThumb src={w.image} size={56} className="max-sm:hidden" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-3">
                    {w.image && <WishThumb src={w.image} size={48} className="sm:hidden" />}
                    <h3 className="font-display text-2xl leading-tight">{w.title}</h3>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                    {w.price !== undefined ? (
                      <span className="tabular font-mono">{money(w.price)}</span>
                    ) : (
                      <button type="button" onClick={() => setEditing(w)} className="chip bg-gold-soft/70 px-2 py-0.5 text-xs font-semibold text-ink hover:bg-gold-soft">
                        + prix
                      </button>
                    )}
                    {w.url && (
                      <a href={w.url} target="_blank" rel="noopener noreferrer" className="link-underline inline-flex items-center gap-1 text-ink">
                        {domainOf(w.url)} <ArrowUpRight size={13} aria-hidden />
                        <span className="sr-only">(nouvel onglet)</span>
                      </a>
                    )}
                    {w.note && <span className="w-full text-pretty">{w.note}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleFavorite({ wishId: w._id })}
                    aria-pressed={w.favorite}
                    aria-label={w.favorite ? `Retirer « ${w.title} » des coups de cœur` : `Marquer « ${w.title} » comme coup de cœur`}
                    className={`btn btn-icon btn-sm ${w.favorite ? "text-red" : "text-ink/35 hover:text-red"}`}
                  >
                    <motion.span key={String(w.favorite)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 15 }}>
                      <Heart size={19} className={w.favorite ? "fill-red" : ""} />
                    </motion.span>
                  </button>
                  <button type="button" onClick={() => setEditing(w)} className="btn btn-icon btn-sm text-ink/50 hover:text-ink" aria-label={`Modifier « ${w.title} »`}>
                    <Pencil size={17} />
                  </button>
                  <button type="button" onClick={() => setDeleting(w)} className="btn btn-icon btn-sm text-ink/50 hover:text-red" aria-label={`Supprimer « ${w.title} »`}>
                    <Trash2 size={17} />
                  </button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title="Nouvelle envie" description="Plus c’est précis, plus c’est facile à offrir.">
        <WishForm submitLabel="Ajouter à ma liste" onSubmit={submitNew} />
      </Sheet>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Modifier l’envie">
        {editing && (
          <WishForm
            key={editing._id}
            initial={editing}
            submitLabel="Enregistrer"
            onSubmit={async (w) => {
              try {
                await update({ wishId: editing._id, ...w });
                toast("Envie modifiée");
                setEditing(null);
                return true;
              } catch (e) {
                toast(errorMessage(e), "error");
                return false;
              }
            }}
          />
        )}
      </Sheet>

      <Sheet open={deleting !== null} onClose={() => setDeleting(null)} title="Retirer cette envie ?" description={deleting ? `« ${deleting.title} » disparaîtra de ${child ? `la liste de ${child.name}` : "ta liste"}. Si quelqu’un s’en occupait déjà, il sera prévenu, sans que tu saches qui.` : undefined}>
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" className="btn btn-ghost" onClick={() => setDeleting(null)}>
            Garder
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              if (!deleting) return;
              try {
                await remove({ wishId: deleting._id });
                toast("Envie retirée");
              } catch (e) {
                toast(errorMessage(e), "error");
              }
              setDeleting(null);
            }}
          >
            Retirer
          </button>
        </div>
      </Sheet>
    </section>
  );
}

export function ListSkeleton() {
  return (
    <div className="mt-8 grid gap-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="card h-24 animate-pulse opacity-60" style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </div>
  );
}
