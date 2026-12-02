"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowUpRight, Check, Gift, Users } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { countdownLabel, money, plural } from "@/lib/format";
import { Avatar } from "./Avatar";
import { PageLoader } from "./RequireAuth";
import { TopBar } from "./TopBar";
import { WishThumb } from "./WishThumb";

export function Basket() {
  const data = useQuery(api.claims.myBasket);
  // Mises à jour optimistes : la case se coche tout de suite, sans attendre le serveur.
  const setPurchased = useMutation(api.claims.setPurchased).withOptimisticUpdate((store, { claimId, purchased }) => {
    const cur = store.getQuery(api.claims.myBasket, {});
    if (!cur) return;
    store.setQuery(api.claims.myBasket, {}, {
      ...cur,
      rows: cur.rows.map((r) => (r.claimId === claimId ? { ...r, purchased } : r)),
    });
  });
  const setSettled = useMutation(api.claims.setSettled).withOptimisticUpdate((store, { shareId, settled }) => {
    const cur = store.getQuery(api.claims.myBasket, {});
    if (!cur) return;
    const flip = <T extends { shareId: Id<"shares">; settled: boolean }>(l: T[]) =>
      l.map((d) => (d.shareId === shareId ? { ...d, settled } : d));
    store.setQuery(api.claims.myBasket, {}, { ...cur, iOwe: flip(cur.iOwe), owedToMe: flip(cur.owedToMe) });
  });

  if (data === undefined || data === null) {
    return (
      <>
        <TopBar />
        <PageLoader />
      </>
    );
  }

  const byEvent = new Map<string, { title: string; date: number; id: Id<"events">; rows: typeof data.rows }>();
  for (const r of data.rows) {
    const g = byEvent.get(r.event._id) ?? { title: r.event.title, date: r.event.date, id: r.event._id, rows: [] };
    g.rows.push(r);
    byEvent.set(r.event._id, g);
  }
  const done = data.rows.filter((r) => r.purchased).length;

  return (
    <>
      <TopBar />
      <main id="contenu" className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-12">
        <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
          <p className="eyebrow text-red">Tout ce que tu offres</p>
          <h1 className="display-lg mt-3">
            Ma <em>hotte</em>
          </h1>
          <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[24px] bg-[var(--line)] sm:grid-cols-4">
            <Stat label="Mon budget" value={money(data.totals.budget)} />
            <Stat label="Achetés" value={`${done}/${data.rows.length}`} />
            <Stat label="On me doit" value={money(data.totals.owedToMe)} tone={data.totals.owedToMe > 0 ? "moss" : undefined} />
            <Stat label="Je dois" value={money(data.totals.iOwe)} tone={data.totals.iOwe > 0 ? "red" : undefined} />
          </dl>
        </motion.header>

        {data.rows.length === 0 ? (
          <div className="card mx-auto mt-14 max-w-xl p-10 text-center">
            <Gift className="mx-auto text-red" size={32} aria-hidden />
            <h2 className="mt-6 text-3xl">Ta hotte est vide</h2>
            <p className="mt-2 text-muted">Ouvre un Noël, choisis un proche et réserve une de ses envies.</p>
            <Link href="/" className="btn btn-ink mt-8">
              Voir mes Noëls
            </Link>
          </div>
        ) : (
          <div className="mt-14 grid gap-14 lg:grid-cols-[1.4fr_1fr]">
            <section aria-labelledby="a-offrir">
              <h2 id="a-offrir" className="text-3xl">
                À offrir
              </h2>
              <div className="mt-6 grid gap-8">
                {[...byEvent.values()].map((g) => (
                  <div key={g.id}>
                    <Link href={`/noel/${g.id}?vue=offrir`} className="group mb-3 flex items-baseline justify-between gap-3">
                      <span className="eyebrow text-muted group-hover:text-ink">{g.title}</span>
                      <span className="eyebrow text-red">{countdownLabel(g.date)}</span>
                    </Link>
                    <ul className="card divide-y divide-[var(--line)]">
                      {g.rows.map((r) => (
                        <li key={r.claimId} className="flex items-center gap-4 p-4 sm:p-5">
                          {r.isBuyer ? (
                            <label className="relative grid h-7 w-7 shrink-0 cursor-pointer place-items-center">
                              <input
                                type="checkbox"
                                checked={r.purchased}
                                onChange={(e) => setPurchased({ claimId: r.claimId, purchased: e.target.checked })}
                                className="peer absolute inset-0 cursor-pointer appearance-none rounded-full border-2 border-[var(--line-strong)] checked:border-moss checked:bg-moss"
                                aria-label={`Marquer « ${r.wishTitle} » comme acheté`}
                              />
                              <Check size={15} className="pointer-events-none relative text-snow opacity-0 peer-checked:opacity-100" aria-hidden />
                            </label>
                          ) : (
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-paper-2 text-muted" title={`${r.buyer.name} achète`}>
                              <Users size={14} aria-hidden />
                            </span>
                          )}
                          {r.wishImage && <WishThumb src={r.wishImage} size={44} className="max-[420px]:hidden" />}
                          <div className="min-w-0 flex-1">
                            <p className={`font-display text-xl leading-tight ${r.purchased ? "text-muted line-through decoration-1" : ""}`}>
                              {r.wishTitle}
                              {r.wishUrl && (
                                <a href={r.wishUrl} target="_blank" rel="noopener noreferrer" className="ml-2 inline-block align-middle text-muted hover:text-ink" aria-label="Ouvrir le lien (nouvel onglet)">
                                  <ArrowUpRight size={15} />
                                </a>
                              )}
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                              <span className="inline-flex items-center gap-1.5">
                                <Avatar person={r.recipient} size={18} /> pour {r.recipient.name}
                              </span>
                              {r.mode === "group" && (
                                <span>
                                  · à {r.participants}
                                  {!r.isBuyer && <> · {r.buyer.name} achète</>}
                                  {r.remaining > 0 && <span className="text-red-2"> · reste {money(r.remaining)}</span>}
                                </span>
                              )}
                              {r.archived && <span className="text-red-2">· retirée de sa liste</span>}
                            </p>
                          </div>
                          <span className="tabular shrink-0 font-mono text-sm">{r.myAmount ? money(r.myAmount) : "—"}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            <section aria-labelledby="comptes">
              <h2 id="comptes" className="text-3xl">
                Les comptes
              </h2>
              <p className="mt-2 text-sm text-muted">Pour les cadeaux communs : l’acheteur avance, les autres remboursent leur part.</p>
              <Debts
                title="On me doit"
                empty="Personne ne te doit rien."
                rows={data.owedToMe.map((d) => ({ ...d, who: d.from, verb: "Reçu" }))}
                onToggle={(id, v) => setSettled({ shareId: id, settled: v })}
              />
              <Debts
                title="Je dois"
                empty="Tu ne dois rien à personne."
                rows={data.iOwe.map((d) => ({ ...d, who: d.to, verb: "Payé" }))}
                onToggle={(id, v) => setSettled({ shareId: id, settled: v })}
              />
            </section>
          </div>
        )}
      </main>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "moss" | "red" }) {
  return (
    <div className="bg-card p-5 sm:p-6">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`tabular mt-1 font-display text-3xl sm:text-4xl ${tone === "moss" ? "text-moss" : tone === "red" ? "text-red" : ""}`}>{value}</dd>
    </div>
  );
}

function Debts({
  title,
  empty,
  rows,
  onToggle,
}: {
  title: string;
  empty: string;
  rows: { shareId: Id<"shares">; who: { name: string; hue: number }; amount: number; wishTitle: string; settled: boolean; verb: string; eventTitle: string }[];
  onToggle: (id: Id<"shares">, settled: boolean) => void;
}) {
  const open = rows.filter((r) => !r.settled);
  return (
    <div className="mt-6">
      <h3 className="eyebrow mb-3 flex justify-between text-muted">
        {title} <span>{plural(open.length, "en attente", "en attente")}</span>
      </h3>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--line-strong)] p-4 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="card divide-y divide-[var(--line)]">
          {rows.map((r) => (
            <li key={r.shareId} className={`flex items-center gap-3 p-4 ${r.settled ? "opacity-60" : ""}`}>
              <Avatar person={r.who} size={32} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{r.who.name}</p>
                <p className="truncate text-xs text-muted">{r.wishTitle}</p>
              </div>
              <span className={`tabular font-mono text-sm ${r.settled ? "line-through" : ""}`}>{money(r.amount)}</span>
              <button
                type="button"
                onClick={() => onToggle(r.shareId, !r.settled)}
                aria-pressed={r.settled}
                className={`btn btn-sm ${r.settled ? "bg-moss text-snow" : "btn-ghost"}`}
              >
                {r.settled ? <Check size={14} aria-hidden /> : null} {r.verb}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
