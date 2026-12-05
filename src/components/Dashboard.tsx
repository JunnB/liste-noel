"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowRight, ArrowUpRight, ChevronRight, Gift, Plus, Ticket } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@convex/_generated/api";
import { countdownLabel, daysUntil, errorMessage, fromDateInput, greeting, longDate, money, plural, toDateInput } from "@/lib/format";
import { AvatarStack } from "./Avatar";
import { GuideBanner } from "./guide/GuideBanner";
import { Star } from "./Logo";
import { PageLoader } from "./RequireAuth";
import { Sheet } from "./Sheet";
import { useToast } from "./Toast";
import { TopBar } from "./TopBar";

export function Dashboard() {
  const me = useQuery(api.users.me);
  const events = useQuery(api.events.mine);
  const basket = useQuery(api.claims.myBasket);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  if (me === undefined || events === undefined) {
    return (
      <>
        <TopBar />
        <PageLoader />
      </>
    );
  }

  const soonest = events.find((e) => daysUntil(e.date) >= 0);
  // À venir : le plus proche en tête. Passés : le plus récent en tête, repliés en bas.
  const upcomingEvents = events.filter((e) => daysUntil(e.date) >= 0);
  const pastEvents = events.filter((e) => daysUntil(e.date) < 0).reverse();
  // La hotte de l'accueil ne parle que des Noëls à venir ; les comptes, eux, restent tous visibles tant qu'ils ne sont pas réglés.
  const upcoming = basket ? basket.rows.filter((r) => daysUntil(r.event.date) >= 0) : [];
  const upcomingBudget = upcoming.reduce((t, r) => t + r.myAmount, 0);
  const upcomingToBuy = upcoming.filter((r) => r.isBuyer && !r.purchased).length;

  return (
    <>
      <TopBar />
      <main id="contenu" className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-12">
        <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
          <p className="eyebrow text-muted">{new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</p>
          <h1 className="display-lg mt-3">
            {greeting()} <em>{me?.name}</em>.
          </h1>
          {soonest && (
            <p className="mt-4 max-w-xl text-lg text-muted">
              {daysUntil(soonest.date) === 0 ? (
                <>C’est le grand jour pour « {soonest.title} ».</>
              ) : (
                <>
                  Plus que <strong className="font-semibold text-ink">{plural(daysUntil(soonest.date), "jour", "jours")}</strong> avant « {soonest.title} ».
                </>
              )}
            </p>
          )}
        </motion.header>

        <GuideBanner />

        {events.length === 0 ? (
          <EmptyState onCreate={() => setCreateOpen(true)} onJoin={() => setJoinOpen(true)} />
        ) : (
          <>
            <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-3xl">Mes Noëls</h2>
              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setJoinOpen(true)}>
                  <Ticket size={16} aria-hidden /> J’ai un code
                </button>
                <button type="button" className="btn btn-ink btn-sm" onClick={() => setCreateOpen(true)}>
                  <Plus size={16} aria-hidden /> Nouveau Noël
                </button>
              </div>
            </div>
            {upcomingEvents.length === 0 && (
              <p className="mt-6 rounded-2xl border border-dashed border-[var(--line-strong)] p-5 text-muted">
                Aucun Noël à venir. Crée le prochain ou rejoins-en un avec un code.
              </p>
            )}
            <ul className="mt-6 grid gap-5 md:grid-cols-2">
              {upcomingEvents.map((e, i) => (
                <motion.li
                  key={e._id}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.08, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                >
                  <EventCard event={e} featured={i === 0} />
                </motion.li>
              ))}
            </ul>
            {pastEvents.length > 0 && (
              <details className="group/past mt-10">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-lg font-semibold text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                  <ChevronRight size={18} className="transition-transform group-open/past:rotate-90" aria-hidden />
                  Noëls passés <span className="tabular font-mono text-sm">({pastEvents.length})</span>
                </summary>
                <ul className="mt-5 grid gap-5 md:grid-cols-2">
                  {pastEvents.map((e) => (
                    <li key={e._id} className="opacity-80">
                      <EventCard event={e} featured={false} />
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}

        {basket && (upcoming.length > 0 || basket.totals.owedToMe > 0 || basket.totals.iOwe > 0) && (
          <motion.section
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8 }}
            className="mt-14"
            aria-labelledby="hotte-titre"
          >
            <Link href="/hotte" className="card group flex flex-col gap-6 p-6 transition-shadow hover:shadow-[0_0_0_1.5px_var(--color-ink)] sm:flex-row sm:items-center sm:justify-between sm:p-8">
              <div className="flex items-center gap-4">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-red text-snow">
                  <Gift size={24} aria-hidden />
                </span>
                <div>
                  <h2 id="hotte-titre" className="text-3xl">
                    Ma hotte
                  </h2>
                  <p className="text-muted">
                    {upcoming.length > 0 ? (
                      <>
                        {plural(upcoming.length, "cadeau", "cadeaux")} à offrir pour {soonest && upcoming.every((r) => r.event._id === soonest._id) ? `« ${soonest.title} »` : "les Noëls à venir"}
                        {upcomingToBuy > 0 && <> · {plural(upcomingToBuy, "reste", "restent")} à acheter</>}
                      </>
                    ) : (
                      <>Des comptes restent à régler</>
                    )}
                  </p>
                </div>
              </div>
              <dl className="flex gap-8 text-sm">
                {upcoming.length > 0 && (
                  <div>
                    <dt className="text-muted">Ma dépense</dt>
                    <dd className="tabular font-display text-2xl">{money(upcomingBudget)}</dd>
                  </div>
                )}
                {basket.totals.owedToMe > 0 && (
                  <div>
                    <dt className="text-muted">On me doit</dt>
                    <dd className="tabular font-display text-2xl text-moss">{money(basket.totals.owedToMe)}</dd>
                  </div>
                )}
                {basket.totals.iOwe > 0 && (
                  <div>
                    <dt className="text-muted">Je dois</dt>
                    <dd className="tabular font-display text-2xl text-red">{money(basket.totals.iOwe)}</dd>
                  </div>
                )}
              </dl>
              <ArrowUpRight className="hidden text-ink/40 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1 sm:block" aria-hidden />
            </Link>
          </motion.section>
        )}
      </main>
      <CreateEventSheet open={createOpen} onClose={() => setCreateOpen(false)} />
      <JoinSheet open={joinOpen} onClose={() => setJoinOpen(false)} />
    </>
  );
}

type EventSummary = FunctionReturnType<typeof api.events.mine>[number];

function EventCard({ event, featured }: { event: EventSummary; featured: boolean }) {
  const ratio = event.othersWishCount ? event.othersClaimedCount / event.othersWishCount : 0;
  return (
    <Link
      href={`/noel/${event._id}`}
      data-tour="event-card"
      className={`group relative flex h-full min-h-64 flex-col justify-between overflow-hidden rounded-[28px] p-7 transition-transform duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1 ${
        featured ? "bg-ink text-snow" : "card"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className={`chip ${featured ? "bg-gold-soft text-ink" : "bg-red-soft text-red-2"}`}>
          <Star className="h-3 w-3" /> {countdownLabel(event.date)}
        </span>
        <ArrowUpRight className="opacity-40 transition-all duration-500 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:opacity-100" aria-hidden />
      </div>
      <div className="mt-10">
        <h3 className="text-4xl leading-[0.95] sm:text-5xl">{event.title}</h3>
        <p className={`mt-2 text-sm first-letter:uppercase ${featured ? "text-snow/70" : "text-muted"}`}>{longDate(event.date)} {new Date(event.date).getUTCFullYear()}</p>
      </div>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <AvatarStack people={event.people} />
        <div className={`text-right text-sm ${featured ? "text-snow/80" : "text-muted"}`}>
          <p>
            Ma liste : <strong className={featured ? "text-snow" : "text-ink"}>{plural(event.myWishCount, "envie", "envies")}</strong>
          </p>
          {event.othersWishCount > 0 && (
            <div className="mt-1.5 flex items-center justify-end gap-2">
              <span className="tabular">
                {event.othersClaimedCount}/{event.othersWishCount} réservées
              </span>
              <span className={`h-1.5 w-16 overflow-hidden rounded-full ${featured ? "bg-snow/15" : "bg-paper-2"}`} aria-hidden>
                <span className="block h-full rounded-full bg-gold" style={{ width: `${ratio * 100}%` }} />
              </span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

function EmptyState({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) {
  return (
    <div className="mt-12 grid gap-5 md:grid-cols-2">
      <button type="button" onClick={onCreate} className="group relative overflow-hidden rounded-[28px] bg-ink p-8 text-left text-snow transition-transform duration-500 hover:-translate-y-1">
        <Star className="h-8 w-8 text-gold transition-transform duration-700 group-hover:rotate-[72deg]" />
        <h2 className="mt-14 text-4xl">Organiser un Noël</h2>
        <p className="mt-2 max-w-sm text-snow/75">Crée l’événement, écris ta liste, puis invite la famille avec un lien.</p>
        <span className="btn btn-primary mt-8">
          Commencer <ArrowRight size={16} aria-hidden />
        </span>
      </button>
      <button type="button" onClick={onJoin} className="card group p-8 text-left transition-transform duration-500 hover:-translate-y-1">
        <Ticket className="h-8 w-8 text-red" aria-hidden />
        <h2 className="mt-14 text-4xl">On m’a invité</h2>
        <p className="mt-2 max-w-sm text-muted">Tu as reçu un code de six caractères ? Entre-le pour rejoindre le Noël de tes proches.</p>
        <span className="btn btn-ghost mt-8">
          Entrer un code <ArrowRight size={16} aria-hidden />
        </span>
      </button>
    </div>
  );
}

export function CreateEventSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useMutation(api.events.create);
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => {
    const now = new Date();
    const y = now.getMonth() === 11 && now.getDate() > 25 ? now.getFullYear() + 1 : now.getFullYear();
    return toDateInput(Date.UTC(y, 11, 24, 12));
  });
  const [busy, setBusy] = useState(false);

  return (
    <Sheet open={open} onClose={onClose} title="Nouveau Noël" description="Tu pourras inviter tes proches juste après.">
      <form
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const id = await create({ title, date: date ? fromDateInput(date) : undefined });
            router.push(`/noel/${id}?bienvenue=1`);
          } catch (err) {
            toast(errorMessage(err), "error");
            setBusy(false);
          }
        }}
      >
        <label className="field">
          <span>Nom</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Noël chez Mamie"
            required
            maxLength={60}
            autoFocus
          />
        </label>
        <label className="field">
          <span>Le jour J</span>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <button className="btn btn-primary h-13 text-base" disabled={busy || !title.trim()}>
          Créer le Noël
        </button>
      </form>
    </Sheet>
  );
}

export function JoinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const clean = code.replace(/[^a-zA-Z0-9]/g, "");
  return (
    <Sheet open={open} onClose={onClose} title="Rejoindre un Noël" description="Le code est dans le lien que l’organisateur t’a envoyé.">
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (clean.length === 6) router.push(`/rejoindre/${clean.toUpperCase()}`);
        }}
      >
        <label className="field">
          <span>Code d’invitation</span>
          <input
            className="input text-center font-mono text-2xl uppercase tracking-[0.3em]"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABC-123"
            maxLength={8}
            autoComplete="off"
            autoFocus
            required
          />
        </label>
        <button className="btn btn-ink h-13 text-base" disabled={clean.length !== 6}>
          Continuer <ArrowRight size={16} aria-hidden />
        </button>
      </form>
    </Sheet>
  );
}
