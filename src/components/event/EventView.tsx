"use client";

import { useMutation, useQuery } from "convex/react";
import { Baby, Check, Copy, Gift, ListChecks, MoreHorizontal, Plus, Share2, UserPlus } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { countdownLabel, daysUntil, errorMessage, fromDateInput, longDate, toDateInput } from "@/lib/format";
import { Avatar, AvatarStack } from "../Avatar";
import { Star } from "../Logo";
import { PageLoader } from "../RequireAuth";
import { Sheet } from "../Sheet";
import { Snow } from "../Snow";
import { useToast } from "../Toast";
import { TopBar } from "../TopBar";
import { GivePanel } from "./GivePanel";
import { MyList } from "./MyList";

type Tab = "ma-liste" | "offrir";

export function EventView({ eventId }: { eventId: Id<"events"> }) {
  const event = useQuery(api.events.get, { eventId });
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [childOpen, setChildOpen] = useState(false);
  const tab: Tab = params.get("vue") === "offrir" ? "offrir" : "ma-liste";
  const selected = (params.get("pour") as Id<"users"> | null) ?? null;
  const listOf = (params.get("liste") as Id<"users"> | null) ?? null;

  const setParams = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) (v === null ? p.delete(k) : p.set(k, v));
    p.delete("bienvenue");
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  if (event === undefined) {
    return (
      <>
        <TopBar />
        <PageLoader />
      </>
    );
  }
  if (event === null) {
    return (
      <>
        <TopBar />
        <main id="contenu" className="mx-auto max-w-xl px-4 py-24 text-center">
          <h1 className="display-lg">Ce Noël est introuvable</h1>
          <p className="mt-4 text-muted">Il a peut-être été supprimé, ou tu n’en fais pas (encore) partie.</p>
          <Link href="/" className="btn btn-ink mt-8">
            Retour à mes Noëls
          </Link>
        </main>
      </>
    );
  }

  const others = event.people.filter((p) => !p.isMe);
  const d = daysUntil(event.date);
  const show = (t: Tab) => {
    setParams({ vue: t === "offrir" ? "offrir" : null });
    requestAnimationFrame(() => document.getElementById("panel")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <>
      <div className="relative isolate overflow-hidden bg-ink text-snow">
        <Snow density={45} />
        <TopBar tone="snow" />
        <header className="relative mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pb-14 sm:pt-12">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
            <p className="eyebrow flex items-center gap-2 text-gold-soft">
              <Star className="h-3 w-3 text-gold" /> <span className="first-letter:uppercase">{longDate(event.date)}</span>
            </p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
              <h1 className="display-lg max-w-3xl">{event.title}</h1>
              <p className="font-display text-5xl italic leading-none text-gold-soft sm:text-6xl" aria-label={d > 0 ? `Dans ${d} jours` : countdownLabel(event.date)}>
                {countdownLabel(event.date)}
              </p>
            </div>
            {event.note && <p className="mt-4 max-w-2xl text-snow/80">{event.note}</p>}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <AvatarStack people={event.people} max={7} />
              <span className="mr-auto text-sm text-snow/75">{event.people.length > 1 ? `${event.people.length} personnes` : "Juste toi pour l’instant"}</span>
              {event.isOwner ? (
                <button type="button" className="btn btn-snow btn-sm" data-tour="invite" onClick={() => setInviteOpen(true)}>
                  <UserPlus size={16} aria-hidden /> Inviter
                </button>
              ) : (
                <button type="button" className="btn btn-icon btn-sm text-snow hover:bg-snow/10" data-tour="invite" onClick={() => setInviteOpen(true)} aria-label="Inviter">
                  <UserPlus size={19} aria-hidden />
                </button>
              )}
              <button type="button" className="btn btn-icon btn-sm text-snow hover:bg-snow/10" onClick={() => setSettingsOpen(true)} aria-label="Réglages de l’événement">
                <MoreHorizontal size={20} />
              </button>
            </div>
            {!event.isOwner && (
              // Invité : ce qu'on vient faire ici, c'est offrir (et écrire sa liste), pas inviter.
              <div className="mt-6 grid grid-cols-2 gap-3 sm:flex">
                <button type="button" data-tour="tab-offrir" className={`btn h-13 text-base ${tab === "offrir" ? "btn-primary" : "btn-snow"}`} onClick={() => show("offrir")}>
                  <Gift size={18} aria-hidden /> Offrir{others.length ? ` · ${others.length}` : ""}
                </button>
                <button type="button" data-tour="tab-ma-liste" className={`btn h-13 text-base ${tab === "ma-liste" ? "btn-primary" : "btn-snow"}`} onClick={() => show("ma-liste")}>
                  <ListChecks size={18} aria-hidden /> Ma liste
                </button>
              </div>
            )}
          </motion.div>
        </header>
      </div>

      <div className="sticky top-0 z-30 border-b border-[var(--line)] bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl gap-1 px-4 py-2 sm:px-6" role="tablist" aria-label="Sections">
          {(
            [
              ["ma-liste", "Ma liste"],
              ["offrir", `Offrir${others.length ? ` · ${others.length}` : ""}`],
            ] as const
          ).map(([t, label]) => (
            <button
              key={t}
              role="tab"
              type="button"
              data-tour={`tab-${t}`}
              aria-selected={tab === t}
              aria-controls="panel"
              onClick={() => setParams({ vue: t === "offrir" ? "offrir" : null })}
              className={`relative rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${tab === t ? "text-snow" : "bg-card text-ink shadow-[0_0_0_1px_var(--line)] hover:shadow-[0_0_0_1.5px_var(--line-strong)]"}`}
            >
              {tab === t && <motion.span layoutId="event-tab" className="absolute inset-0 rounded-full bg-red" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <main id="contenu" className="mx-auto max-w-6xl px-4 pb-28 pt-10 sm:px-6" >
        <div id="panel" role="tabpanel" className="scroll-mt-20">
          {tab === "ma-liste" ? (
            <ListsPanel
              event={event}
              listOf={listOf}
              onPick={(id) => setParams({ liste: id })}
              onAddChild={() => setChildOpen(true)}
              onInvite={() => setInviteOpen(true)}
            />
          ) : (
            <GivePanel event={event} selected={selected} onSelect={(id) => setParams({ vue: "offrir", pour: id })} onInvite={() => setInviteOpen(true)} />
          )}
        </div>
      </main>

      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} code={event.code} title={event.title} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} event={event} />
      <ChildSheet open={childOpen} onClose={() => setChildOpen(false)} eventId={event._id} onDone={(id) => setParams({ vue: null, liste: id })} />
    </>
  );
}

/** « Ma liste », et celles des enfants dont je m'occupe. */
function ListsPanel({
  event,
  listOf,
  onPick,
  onAddChild,
  onInvite,
}: {
  event: EventData;
  listOf: Id<"users"> | null;
  onPick: (id: Id<"users"> | null) => void;
  onAddChild: () => void;
  onInvite: () => void;
}) {
  const kids = event.people.filter((p) => p.managedByMe);
  const child = kids.find((k) => k._id === listOf);
  const me = event.people.find((p) => p.isMe);
  const others = event.people.filter((p) => !p.isMe);
  const removeChild = useMutation(api.children.removeFromEvent);
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);

  return (
    <>
      {kids.length > 0 && (
        <div className="-mx-4 mb-10 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="flex w-max items-center gap-2" role="tablist" aria-label="Quelle liste">
            {[me, ...kids].map((p) =>
              p ? (
                <button
                  key={p._id}
                  type="button"
                  role="tab"
                  aria-selected={(child?._id ?? me?._id) === p._id}
                  onClick={() => onPick(p.isMe ? null : p._id)}
                  className={`flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-sm font-semibold transition-colors ${
                    (child?._id ?? me?._id) === p._id ? "bg-ink text-snow" : "bg-card text-ink shadow-[0_0_0_1px_var(--line)] hover:shadow-[0_0_0_1.5px_var(--line-strong)]"
                  }`}
                >
                  <Avatar person={p} size={30} />
                  {p.isMe ? "Ma liste" : p.name}
                </button>
              ) : null,
            )}
            <button type="button" onClick={onAddChild} className="btn btn-sm text-ink/70 hover:bg-ink/5 hover:text-ink">
              <Plus size={15} aria-hidden /> Un enfant
            </button>
          </div>
        </div>
      )}

      <MyList key={child?._id ?? "moi"} eventId={event._id} alone={others.length === 0} onInvite={onInvite} child={child} />

      {child ? (
        <div className="mt-10 flex justify-center">
          {confirm ? (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-red-soft p-3 text-sm">
              <span className="px-2 text-red-2">Retirer {child.name} de ce Noël ? Sa liste ici sera effacée.</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(false)}>
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  try {
                    await removeChild({ eventId: event._id, childId: child._id });
                    onPick(null);
                    toast(`${child.name} ne fait plus partie de ce Noël`);
                  } catch (e) {
                    toast(errorMessage(e), "error");
                  }
                  setConfirm(false);
                }}
              >
                Retirer
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-sm text-ink/55 hover:text-red-2" onClick={() => setConfirm(true)}>
              Retirer {child.name} de ce Noël
            </button>
          )}
        </div>
      ) : (
        kids.length === 0 && (
          <button
            type="button"
            onClick={onAddChild}
            className="mt-10 flex w-full items-center gap-4 rounded-[24px] border border-dashed border-[var(--line-strong)] p-5 text-left transition-colors hover:border-ink/40 hover:bg-card"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold-soft text-ink">
              <Baby size={20} aria-hidden />
            </span>
            <span>
              <span className="block font-semibold">Des enfants trop petits pour avoir un compte ?</span>
              <span className="block text-sm text-muted">Tiens leur liste ici. La famille la verra comme les autres.</span>
            </span>
          </button>
        )
      )}
    </>
  );
}

function ChildSheet({ open, onClose, eventId, onDone }: { open: boolean; onClose: () => void; eventId: Id<"events">; onDone: (id: Id<"users">) => void }) {
  const kids = useQuery(api.children.mine, open ? { eventId } : "skip");
  const create = useMutation(api.children.create);
  const addToEvent = useMutation(api.children.addToEvent);
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const available = (kids ?? []).filter((k) => !k.inEvent);

  return (
    <Sheet open={open} onClose={onClose} title="La liste d’un enfant" description="Tu l’écris pour lui ou elle, les autres réservent comme d’habitude. Tu peux aussi lui offrir ses envies.">
      {available.length > 0 && (
        <div className="mb-6">
          <p className="eyebrow mb-3 text-muted">Déjà dans un autre Noël</p>
          <div className="flex flex-wrap gap-2">
            {available.map((k) => (
              <button
                key={k._id}
                type="button"
                className="flex items-center gap-2 rounded-full bg-card py-1.5 pl-1.5 pr-4 text-sm font-semibold shadow-[0_0_0_1px_var(--line)] hover:shadow-[0_0_0_1.5px_var(--line-strong)]"
                onClick={async () => {
                  try {
                    await addToEvent({ eventId, childId: k._id });
                    toast(`${k.name} est de la fête`);
                    onClose();
                    onDone(k._id);
                  } catch (e) {
                    toast(errorMessage(e), "error");
                  }
                }}
              >
                <Avatar person={k} size={28} /> {k.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const id = await create({ eventId, name });
            toast(`Liste de ${name.trim()} créée`);
            setName("");
            onClose();
            onDone(id);
          } catch (err) {
            toast(errorMessage(err), "error");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="field">
          <span>Son prénom</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} placeholder="Léo" autoComplete="off" />
        </label>
        <button className="btn btn-primary h-13 text-base" disabled={busy || !name.trim()}>
          Créer sa liste
        </button>
      </form>
    </Sheet>
  );
}

function InviteSheet({ open, onClose, code, title }: { open: boolean; onClose: () => void; code: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/rejoindre/${code.replace("-", "")}`;
  useEffect(() => setCanShare(typeof navigator !== "undefined" && "share" in navigator), []);
  const message = `Rejoins « ${title} » sur Sous le sapin pour partager nos listes de Noël : ${url}`;

  return (
    <Sheet open={open} onClose={onClose} title="Inviter tes proches" description="Envoie le lien sur le groupe de la famille. Chacun crée son compte et écrit sa liste.">
      <div className="rounded-3xl bg-ink p-6 text-center text-snow">
        <p className="eyebrow text-gold-soft">Code d’invitation</p>
        <p className="mt-2 font-mono text-4xl tracking-[0.2em]">{code}</p>
      </div>
      <div className="mt-5 grid gap-3">
        <button
          type="button"
          className="btn btn-primary h-13 text-base"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} {copied ? "Lien copié !" : "Copier le lien"}
        </button>
        <div className="grid grid-cols-2 gap-3">
          <a className="btn btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
          {canShare ? (
            <button type="button" className="btn btn-ghost" onClick={() => navigator.share({ title, text: message, url }).catch(() => {})}>
              <Share2 size={16} aria-hidden /> Partager…
            </button>
          ) : (
            <a className="btn btn-ghost" href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(message)}`}>
              E-mail
            </a>
          )}
        </div>
      </div>
      <p className="mt-4 break-all text-center font-mono text-xs text-muted">{url}</p>
    </Sheet>
  );
}

type EventData = NonNullable<FunctionReturnType<typeof api.events.get>>;

function SettingsSheet({ open, onClose, event }: { open: boolean; onClose: () => void; event: EventData }) {
  const update = useMutation(api.events.update);
  const remove = useMutation(api.events.remove);
  const leave = useMutation(api.events.leave);
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState(event.title);
  const [date, setDate] = useState(toDateInput(event.date));
  const [note, setNote] = useState(event.note ?? "");
  const [confirming, setConfirming] = useState(false);

  if (!event.isOwner) {
    return (
      <Sheet open={open} onClose={onClose} title="Quitter ce Noël ?" description="Ta liste et tes participations seront supprimées. Tu pourras revenir avec le code.">
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Rester
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              try {
                await leave({ eventId: event._id });
                router.replace("/");
              } catch (e) {
                toast(errorMessage(e), "error");
              }
            }}
          >
            Quitter
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onClose={onClose} title="Réglages" description="Tu es l’organisateur de ce Noël.">
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await update({ eventId: event._id, title, note, date: fromDateInput(date) });
            toast("Modifications enregistrées");
            onClose();
          } catch (err) {
            toast(errorMessage(err), "error");
          }
        }}
      >
        <label className="field">
          <span>Nom</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={60} />
        </label>
        <label className="field">
          <span>Le jour J</span>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="field">
          <span>
            Un mot pour la famille <span className="font-normal text-muted">(budget conseillé, lieu…)</span>
          </span>
          <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} placeholder="Budget conseillé : 30 € par personne" />
        </label>
        <button className="btn btn-ink">Enregistrer</button>
      </form>
      <hr className="my-6 border-[var(--line)]" />
      {confirming ? (
        <div className="rounded-2xl bg-red-soft p-4">
          <p className="text-sm font-medium text-red-2">Supprimer définitivement « {event.title} », toutes les listes et les cadeaux communs ?</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
              Annuler
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                try {
                  await remove({ eventId: event._id });
                  router.replace("/");
                } catch (e) {
                  toast(errorMessage(e), "error");
                }
              }}
            >
              Supprimer
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-sm w-full text-red-2 hover:bg-red-soft" onClick={() => setConfirming(true)}>
          Supprimer ce Noël
        </button>
      )}
    </Sheet>
  );
}
