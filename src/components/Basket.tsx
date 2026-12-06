"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowUpRight, Check, Gift, Users } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { countdownLabel, daysUntil, longDate, money, plural } from "@/lib/format";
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

  const [picked, setPicked] = useState<Id<"events"> | null>(null);

  if (data === undefined || data === null) {
    return (
      <>
        <TopBar />
        <PageLoader />
      </>
    );
  }

  const groups = groupByEvent(data.rows, data.iOwe, data.owedToMe);
  const current = groups.find((g) => g.id === picked) ?? groups[0];
  const others = groups.filter((g) => g !== current && g.pendingDebts > 0);

  return (
    <>
      <TopBar />
      <main id="contenu" className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-12">
        <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
          <p className="eyebrow text-red">Ce que tu offres</p>
          <h1 className="display-lg mt-3">
            Ma <em>hotte</em>
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted">
            Les cadeaux que tu as réservés pour tes proches, Noël par Noël. Coche-les une fois achetés. Pour un cadeau à plusieurs, celui qui
            l’achète avance l’argent et les autres le remboursent : tu suis ça dans « Les comptes ».
          </p>
        </motion.header>

        {!current ? (
          <div className="card mx-auto mt-14 max-w-xl p-10 text-center">
            <Gift className="mx-auto text-red" size={32} aria-hidden />
            <h2 className="mt-6 text-3xl">Ta hotte est vide</h2>
            <p className="mt-2 text-muted">Ouvre un Noël, choisis un proche et réserve une de ses envies.</p>
            <Link href="/" className="btn btn-ink mt-8">
              Voir mes Noëls
            </Link>
          </div>
        ) : (
          <>
            {groups.length > 1 && (
              <nav aria-label="Choisir un Noël" className="mt-10">
                <p className="eyebrow mb-3 text-muted">Choisis un Noël</p>
                <div className="grid gap-3">
                  {byYear(groups).map(([year, gs]) => (
                    <div key={year} className="flex items-start gap-3">
                      <span className="tabular w-14 shrink-0 pt-1 font-display text-2xl text-muted">{year}</span>
                      <ul className="flex flex-wrap gap-2">
                        {gs.map((g) => {
                          const on = g === current;
                          return (
                            <li key={g.id}>
                              <button
                                type="button"
                                onClick={() => setPicked(g.id)}
                                aria-pressed={on}
                                aria-label={`${eventLabel(g)}, ${plural(g.rows.length, "cadeau", "cadeaux")}${g.pendingDebts > 0 ? ", comptes à régler" : ""}`}
                                className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                                  on ? "border-ink bg-ink text-snow" : "border-[var(--line-strong)] text-ink/80 hover:border-ink hover:text-ink"
                                } ${g.past && !on ? "opacity-70" : ""}`}
                              >
                                <span>{g.title}</span>
                                <span className={`tabular font-mono text-xs ${on ? "text-snow/70" : "text-muted"}`} aria-hidden>
                                  {g.rows.length}
                                </span>
                                {g.pendingDebts > 0 && <span className="h-2 w-2 rounded-full bg-red" title="Des comptes restent à régler" aria-hidden />}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </nav>
            )}

            <EventBasket
              key={current.id}
              group={current}
              onPurchased={(claimId, purchased) => setPurchased({ claimId, purchased })}
              onSettled={(shareId, settled) => setSettled({ shareId, settled })}
            />

            {others.length > 0 && (
              <aside className="mt-10 rounded-2xl border border-dashed border-[var(--line-strong)] p-5 text-sm">
                <p className="font-semibold">Des comptes restent ouverts sur d’autres Noëls</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {others.map((g) => (
                    <li key={g.id}>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicked(g.id)}>
                        {eventLabel(g)} · {plural(g.pendingDebts, "remboursement", "remboursements")}
                      </button>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
          </>
        )}
      </main>
    </>
  );
}

type BasketData = NonNullable<FunctionReturnType<typeof api.claims.myBasket>>;
type Group = {
  id: Id<"events">;
  title: string;
  date: number;
  past: boolean;
  rows: BasketData["rows"];
  iOwe: BasketData["iOwe"];
  owedToMe: BasketData["owedToMe"];
  pendingDebts: number;
};

/** Regroupe la hotte par Noël : d'abord les Noëls à venir (le plus proche en tête), puis les passés (le plus récent en tête). */
function groupByEvent(rows: BasketData["rows"], iOwe: BasketData["iOwe"], owedToMe: BasketData["owedToMe"]): Group[] {
  const map = new Map<string, Group>();
  for (const r of rows) {
    const g =
      map.get(r.event._id) ??
      ({ id: r.event._id, title: r.event.title, date: r.event.date, past: daysUntil(r.event.date) < 0, rows: [], iOwe: [], owedToMe: [], pendingDebts: 0 } satisfies Group);
    g.rows.push(r);
    map.set(r.event._id, g);
  }
  for (const d of iOwe) map.get(d.eventId)?.iOwe.push(d);
  for (const d of owedToMe) map.get(d.eventId)?.owedToMe.push(d);
  const groups = [...map.values()];
  for (const g of groups) g.pendingDebts = [...g.iOwe, ...g.owedToMe].filter((d) => !d.settled).length;
  const upcoming = groups.filter((g) => !g.past).sort((a, b) => a.date - b.date);
  const past = groups.filter((g) => g.past).sort((a, b) => b.date - a.date);
  return [...upcoming, ...past];
}

/** Range les Noëls par année, dans l'ordre de groupByEvent. */
function byYear(groups: Group[]): [number, Group[]][] {
  const m = new Map<number, Group[]>();
  for (const g of groups) m.set(yearOf(g.date), [...(m.get(yearOf(g.date)) ?? []), g]);
  return [...m.entries()];
}

function yearOf(ts: number) {
  return new Date(ts).getUTCFullYear();
}

/** « Noël en famille 2025 » ; l'année n'est pas répétée si le titre la contient déjà. */
function eventLabel(g: { title: string; date: number }) {
  const y = String(yearOf(g.date));
  return g.title.includes(y) ? g.title : `${g.title} ${y}`;
}

function EventBasket({
  group: g,
  onPurchased,
  onSettled,
}: {
  group: Group;
  onPurchased: (claimId: Id<"claims">, purchased: boolean) => void;
  onSettled: (shareId: Id<"shares">, settled: boolean) => void;
}) {
  const mine = g.rows.filter((r) => r.isBuyer);
  const bought = mine.filter((r) => r.purchased).length;
  const budget = g.rows.reduce((t, r) => t + r.myAmount, 0);
  const balances = balancesOf(g);
  const owedToMe = balances.reduce((t, b) => t + Math.max(0, b.net), 0);
  const iOwe = balances.reduce((t, b) => t + Math.max(0, -b.net), 0);
  const hasGroup = g.rows.some((r) => r.mode === "group");

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="noel-titre"
      className="mt-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-red">{g.past ? "Noël passé" : countdownLabel(g.date)}</p>
          <h2 id="noel-titre" className="mt-2 text-4xl">
            {eventLabel(g)}
          </h2>
          <p className="mt-1 text-muted first-letter:uppercase">
            {longDate(g.date)} {yearOf(g.date)}
          </p>
        </div>
        <Link href={`/noel/${g.id}?vue=offrir`} className="btn btn-ghost btn-sm">
          Ouvrir ce Noël <ArrowUpRight size={15} aria-hidden />
        </Link>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[24px] bg-[var(--line)] sm:grid-cols-4">
        <Stat label="Ma dépense" hint="ma part, tous cadeaux" value={money(budget)} />
        <Stat label="Achetés" hint="parmi ceux que j’achète" value={mine.length ? `${bought}/${mine.length}` : "—"} />
        <Stat label="On me doit" hint="solde net, après compensation" value={money(owedToMe)} tone={owedToMe > 0 ? "moss" : undefined} />
        <Stat label="Je dois" hint="solde net, après compensation" value={money(iOwe)} tone={iOwe > 0 ? "red" : undefined} />
      </dl>

      <div className={`mt-12 grid gap-14 ${hasGroup ? "lg:grid-cols-[1.4fr_1fr]" : ""}`}>
        <section aria-labelledby="a-offrir">
          <h3 id="a-offrir" className="text-3xl">
            Mes cadeaux
          </h3>
          <p className="mt-2 text-sm text-muted">Coche un cadeau quand tu l’as acheté. Le montant à droite, c’est ce que tu paies, toi.</p>
          <ul className="card mt-6 divide-y divide-[var(--line)]">
            {g.rows.map((r) => (
              <li key={r.claimId} className="flex items-center gap-4 p-4 sm:p-5">
                {r.isBuyer ? (
                  <label className="relative grid h-7 w-7 shrink-0 cursor-pointer place-items-center">
                    <input
                      type="checkbox"
                      checked={r.purchased}
                      onChange={(e) => onPurchased(r.claimId, e.target.checked)}
                      className="peer absolute inset-0 cursor-pointer appearance-none rounded-full border-2 border-[var(--line-strong)] checked:border-moss checked:bg-moss"
                      aria-label={`Marquer « ${r.wishTitle} » comme acheté`}
                    />
                    <Check size={15} className="pointer-events-none relative text-snow opacity-0 peer-checked:opacity-100" aria-hidden />
                  </label>
                ) : (
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-paper-2 text-muted" title={`${r.buyer.name} l’achète`}>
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
                        {r.isBuyer ? <> · c’est toi qui achètes</> : <> · {r.buyer.name} achète</>}
                        {r.remaining > 0 && <span className="text-red-2"> · reste {money(r.remaining)} à trouver</span>}
                      </span>
                    )}
                    {!r.isBuyer && r.purchased && <span className="text-moss">· acheté</span>}
                    {r.archived && <span className="text-red-2">· retirée de sa liste</span>}
                  </p>
                </div>
                <span className="tabular shrink-0 font-mono text-sm">{r.myAmount ? money(r.myAmount) : "—"}</span>
              </li>
            ))}
          </ul>
        </section>

        {hasGroup && (
          <section aria-labelledby="comptes">
            <h3 id="comptes" className="text-3xl">
              Les comptes
            </h3>
            <p className="mt-2 text-sm text-muted">
              Ce qui reste à régler avec chacun, une fois tout compensé : si tu dois 50 € à quelqu’un qui t’en doit 50, vous êtes quittes. Le
              détail par cadeau est dessous.
            </p>
            <Balances balances={balances} onToggle={onSettled} />
          </section>
        )}
      </div>
    </motion.section>
  );
}

function Stat({ label, hint, value, tone }: { label: string; hint?: string; value: string; tone?: "moss" | "red" }) {
  return (
    <div className="bg-card p-5 sm:p-6">
      <dt className="text-sm text-muted">
        {label}
        {hint && <span className="block text-xs opacity-75">{hint}</span>}
      </dt>
      <dd className={`tabular mt-1 font-display text-3xl sm:text-4xl ${tone === "moss" ? "text-moss" : tone === "red" ? "text-red" : ""}`}>{value}</dd>
    </div>
  );
}

type Line = { shareId: Id<"shares">; amount: number; wishTitle: string; settled: boolean; toMe: boolean };
// forRecipient : ma part pour le cadeau de la personne elle-même. Elle ne voit
// pas cette dette, donc on ne la compense pas avec le reste.
type Balance = { key: string; who: { _id: Id<"users">; name: string; hue: number }; forRecipient: boolean; net: number; open: number; lines: Line[] };

/** Regroupe les dettes par personne et calcule le solde net. */
function balancesOf(g: Group): Balance[] {
  const map = new Map<string, Balance>();
  const add = (who: Balance["who"], forRecipient: boolean, line: Line) => {
    const key = `${who._id}${forRecipient ? ":cadeau" : ""}`;
    const b = map.get(key) ?? { key, who, forRecipient, net: 0, open: 0, lines: [] };
    b.lines.push(line);
    if (!line.settled) {
      b.net += line.toMe ? line.amount : -line.amount;
      b.open++;
    }
    map.set(key, b);
  };
  for (const d of g.owedToMe) add(d.from, false, { shareId: d.shareId, amount: d.amount, wishTitle: d.wishTitle, settled: d.settled, toMe: true });
  for (const d of g.iOwe) add(d.to, d.forRecipient, { shareId: d.shareId, amount: d.amount, wishTitle: d.wishTitle, settled: d.settled, toMe: false });
  const list = [...map.values()].map((b) => ({ ...b, net: Math.round(b.net * 100) / 100 }));
  // D'abord ce qui reste à régler, du plus gros au plus petit.
  return list.sort((a, b) => Number(b.open > 0) - Number(a.open > 0) || Math.abs(b.net) - Math.abs(a.net) || a.who.name.localeCompare(b.who.name));
}

function Balances({ balances, onToggle }: { balances: Balance[]; onToggle: (id: Id<"shares">, settled: boolean) => void }) {
  if (balances.length === 0) {
    return <p className="mt-6 rounded-2xl border border-dashed border-[var(--line-strong)] p-4 text-sm text-muted">Aucun compte à faire pour ce Noël.</p>;
  }
  return (
    <ul className="mt-6 space-y-3" aria-label="Soldes par personne">
      {balances.map((b) => (
        <BalanceCard key={b.key} balance={b} onToggle={onToggle} />
      ))}
    </ul>
  );
}

function BalanceCard({ balance: b, onToggle }: { balance: Balance; onToggle: (id: Id<"shares">, settled: boolean) => void }) {
  const [showDetail, setShowDetail] = useState(false);
  const pending = b.lines.filter((l) => !l.settled);
  const done = pending.length === 0;
  const settleAll = () => {
    for (const l of pending) onToggle(l.shareId, true);
  };
  return (
    <li className={`card p-4 ${done ? "opacity-70" : ""}`} data-testid="balance">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar person={b.who} size={36} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {b.who.name}
            {b.forRecipient && <span className="ml-2 text-xs font-normal text-muted">pour son propre cadeau · {b.who.name} ne voit pas ce détail</span>}
          </p>
          <p className="text-sm">
            {done ? (
              <span className="text-moss">Tout est réglé</span>
            ) : b.net > 0 ? (
              <span className="text-moss">
                te doit <strong className="tabular font-mono">{money(b.net)}</strong>
              </span>
            ) : b.net < 0 ? (
              <span className="text-red">
                tu lui dois <strong className="tabular font-mono">{money(-b.net)}</strong>
              </span>
            ) : (
              <span className="text-muted">Vous êtes quittes, les sommes s’annulent</span>
            )}
          </p>
        </div>
        {!done && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={settleAll}>
            {b.net > 0 ? "Marquer reçu" : b.net < 0 ? "Marquer payé" : "Marquer réglé"}
          </button>
        )}
      </div>
      <button type="button" className="mt-2 text-xs text-muted underline-offset-2 hover:underline" aria-expanded={showDetail} onClick={() => setShowDetail((v) => !v)}>
        {showDetail ? "Masquer le détail" : `Détail (${plural(b.lines.length, "cadeau", "cadeaux")})`}
      </button>
      {showDetail && (
        <ul className="mt-2 divide-y divide-[var(--line)] border-t border-[var(--line)]">
          {b.lines.map((l) => (
            <li key={l.shareId} className={`flex items-center gap-3 py-2 text-sm ${l.settled ? "opacity-60" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate">{l.wishTitle}</p>
                <p className="text-xs text-muted">{l.toMe ? `${b.who.name} te doit sa part` : `Tu dois ta part à ${b.who.name}`}</p>
              </div>
              <span className={`tabular font-mono ${l.settled ? "line-through" : l.toMe ? "text-moss" : "text-red"}`}>
                {l.toMe ? "+" : "−"}
                {money(l.amount)}
              </span>
              <button
                type="button"
                onClick={() => onToggle(l.shareId, !l.settled)}
                aria-pressed={l.settled}
                className={`btn btn-sm ${l.settled ? "bg-moss text-snow" : "btn-ghost"}`}
              >
                {l.settled ? (
                  <>
                    <Check size={14} aria-hidden /> Réglé
                  </>
                ) : (
                  "Marquer réglé"
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
