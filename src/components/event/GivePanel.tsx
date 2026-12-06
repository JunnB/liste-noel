"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { AlertTriangle, ArrowUpRight, Check, Gift, Heart, Pencil, ShoppingBag, Sparkles, Trash2, UserPlus, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useContext, useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { domainOf, errorMessage, money, parseAmount } from "@/lib/format";
import { Avatar } from "../Avatar";
import { Sheet } from "../Sheet";
import { useToast } from "../Toast";
import { WishThumb } from "../WishThumb";
import { ListSkeleton } from "./MyList";
import { WishForm } from "./WishForm";

type EventData = NonNullable<FunctionReturnType<typeof api.events.get>>;
type Person = EventData["people"][number];

/** Ceux qui peuvent acheter un cadeau commun pour la personne affichée (pas elle, pas les enfants). */
const BuyersContext = createContext<{ people: Person[]; recipientId?: Id<"users"> }>({ people: [] });
type TheirList = NonNullable<FunctionReturnType<typeof api.wishes.theirList>>;
type Item = TheirList["items"][number];

export function GivePanel({
  event,
  selected,
  onSelect,
  onInvite,
}: {
  event: EventData;
  selected: Id<"users"> | null;
  onSelect: (id: Id<"users">) => void;
  onInvite: () => void;
}) {
  // D'abord ceux qui ont un cadeau commun à compléter (et rien de bouclé), puis
  // les autres ; mes propres enfants en dernier, sauf s'ils ont un cadeau à compléter.
  const rank = (p: Person) => (p.urgent ? 0 : p.toComplete ? 1 : p.managedByMe ? 3 : 2);
  const others = event.people.filter((p) => !p.isMe).sort((a, b) => rank(a) - rank(b));
  const current = others.find((p) => p._id === selected) ?? others[0];

  if (others.length === 0) {
    return (
      <div className="card mx-auto mt-4 max-w-xl p-8 text-center sm:p-12">
        <Users className="mx-auto text-red" size={32} aria-hidden />
        <h2 className="mt-6 text-4xl">Personne à gâter… pour l’instant</h2>
        <p className="mt-3 text-muted">Invite tes proches : leurs listes apparaîtront ici, avec ce qui est déjà réservé.</p>
        <button type="button" onClick={onInvite} className="btn btn-primary mt-8">
          <UserPlus size={18} aria-hidden /> Inviter
        </button>
      </div>
    );
  }

  return (
    <section aria-labelledby="offrir-titre">
      <h2 id="offrir-titre" className="sr-only">
        Offrir aux autres
      </h2>
      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0" role="tablist" aria-label="Choisir une personne" data-tour="people">
        <div className="flex w-max gap-2">
          {others.map((p) => {
            const active = p._id === current._id;
            return (
              <button
                key={p._id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onSelect(p._id)}
                className={`relative flex items-center gap-3 rounded-full py-1.5 pl-1.5 pr-4 text-left transition-colors ${active ? "text-snow" : "bg-card text-ink shadow-[0_0_0_1px_var(--line)] hover:shadow-[0_0_0_1.5px_var(--line-strong)]"}`}
              >
                {active && <motion.span layoutId="person-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                <span className="relative">
                  <ProgressRing value={p.wishCount ? (p.claimedCount ?? 0) / p.wishCount : 0}>
                    <Avatar person={p} size={34} />
                  </ProgressRing>
                </span>
                <span className="relative">
                  <span className="block text-sm font-semibold leading-tight">
                    {p.name}
                    {p.isChild && <span className={`ml-1.5 text-[0.7rem] font-medium ${active ? "text-gold-soft" : "text-muted"}`}>enfant</span>}
                  </span>
                  {p.toComplete ? (
                    <span className={`block text-xs font-semibold ${active ? "text-gold-soft" : p.urgent ? "text-red" : "text-gold"}`}>
                      {p.toComplete > 1 ? `${p.toComplete} cadeaux à compléter` : "1 cadeau à compléter"}
                    </span>
                  ) : (
                    <span className={`tabular block text-xs ${active ? "text-snow/70" : "text-muted"}`}>
                      {p.wishCount === 0 ? "liste vide" : `${p.claimedCount}/${p.wishCount} réservées`}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={current._id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, pointerEvents: "none", transition: { duration: 0.15 } }} transition={{ duration: 0.3 }}>
          <BuyersContext.Provider value={{ people: event.people.filter((p) => !p.isChild), recipientId: current._id }}>
            <TheirListView eventId={event._id} person={current} />
          </BuyersContext.Provider>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

function ProgressRing({ value, children }: { value: number; children: React.ReactNode }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid h-[42px] w-[42px] place-items-center">
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 44 44" aria-hidden>
        <circle cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth="2.5" />
        <circle cx="22" cy="22" r={r} fill="none" stroke="var(--color-gold)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value)} style={{ transition: "stroke-dashoffset 1s var(--ease-out-expo)" }} />
      </svg>
      {children}
    </span>
  );
}

function TheirListView({ eventId, person }: { eventId: Id<"events">; person: Person }) {
  const data = useQuery(api.wishes.theirList, { eventId, ownerId: person._id });
  const add = useMutation(api.wishes.add);
  const update = useMutation(api.wishes.update);
  const remove = useMutation(api.wishes.remove);
  const toast = useToast();
  const [giving, setGiving] = useState<{ item: Item; mode: "solo" | "group" | "join" } | null>(null);
  const [surpriseOpen, setSurpriseOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);

  if (data === undefined) return <ListSkeleton />;
  if (data === null) return <p className="mt-8 text-muted">Cette liste n’est pas disponible.</p>;

  const free = data.items.filter((i) => !i.claim).length;
  // Cadeaux communs lancés mais pas encore financés. Tant que la personne n'a aucun
  // cadeau bouclé, ce sont eux qu'il faut compléter avant d'en lancer d'autres.
  const isPartial = (i: Item) => i.claim?.mode === "group" && i.claim.remaining > 0;
  const partial = data.items.filter(isPartial);
  const done = data.items.filter((i) => i.claim && (i.claim.mode === "solo" || i.claim.remaining <= 0)).length;
  const urgent = partial.length > 0 && done === 0;
  const missing = partial.reduce((sum, i) => sum + (i.claim?.remaining ?? 0), 0);
  const items = partial.length ? [...partial, ...data.items.filter((i) => !isPartial(i))] : data.items;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="text-4xl">
            Pour <em>{person.name}</em>
          </h3>
          <p className="mt-2 text-sm text-muted">
            {data.items.length === 0
              ? `${person.name} n’a encore rien écrit.`
              : free === 0
                ? "Tout est réservé. Bravo la famille !"
                : `${free} ${free > 1 ? "envies encore libres" : "envie encore libre"}. ${person.name} ne voit pas ce qui est pris.`}
          </p>
        </div>
        <button type="button" onClick={() => setSurpriseOpen(true)} className="btn btn-ghost btn-sm">
          <Sparkles size={16} aria-hidden /> Ajouter une idée surprise
        </button>
      </div>

      {urgent && (
        <div className="mt-6 flex items-start gap-3 rounded-[22px] bg-red p-5 text-snow" role="status">
          <Users size={22} className="mt-0.5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">
              À compléter en priorité : {partial.length > 1 ? `${partial.length} cadeaux communs` : "un cadeau commun"} déjà lancé{partial.length > 1 ? "s" : ""}, il manque {money(missing)}.
            </p>
            <p className="mt-1 text-sm text-snow/85">
              {person.name} n’a encore aucun cadeau bouclé. Participe à {partial.length > 1 ? "ceux-là" : "celui-là"} plutôt que d’en lancer un autre.
            </p>
          </div>
        </div>
      )}

      {data.items.length === 0 ? (
        <div className="mt-8 rounded-[28px] border-2 border-dashed border-[var(--line-strong)] p-10 text-center text-muted">
          <Gift className="mx-auto mb-4 text-ink/30" size={32} aria-hidden />
          En attendant, tu peux glisser une <button type="button" className="font-semibold text-ink underline underline-offset-4" onClick={() => setSurpriseOpen(true)}>idée surprise</button> : {person.name} ne la verra pas.
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 lg:grid-cols-2">
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <motion.li key={item._id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
                <WishCard
                  item={item}
                  priority={isPartial(item) ? (urgent ? "urgent" : "soft") : null}
                  onGive={(mode) => setGiving({ item, mode })}
                  onEdit={() => setEditing(item)}
                  onDelete={async () => {
                    try {
                      await remove({ wishId: item._id });
                      toast("Idée surprise retirée");
                    } catch (e) {
                      toast(errorMessage(e), "error");
                    }
                  }}
                />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      {giving && <GiveSheet key={giving.item._id + giving.mode} item={giving.item} mode={giving.mode} recipient={person.name} onClose={() => setGiving(null)} />}

      <Sheet open={surpriseOpen} onClose={() => setSurpriseOpen(false)} title="Idée surprise" description={`Visible par tout le monde… sauf ${person.name}.`}>
        <WishForm
          submitLabel={`Ajouter à la liste de ${person.name}`}
          showFavorite={false}
          onSubmit={async (w) => {
            try {
              await add({ eventId, ownerId: person._id, ...w });
              toast("Idée surprise ajoutée");
              setSurpriseOpen(false);
              return true;
            } catch (e) {
              toast(errorMessage(e), "error");
              return false;
            }
          }}
        />
      </Sheet>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Modifier l’idée surprise">
        {editing && (
          <WishForm
            key={editing._id}
            initial={editing}
            showFavorite={false}
            submitLabel="Enregistrer"
            onSubmit={async (w) => {
              try {
                await update({ wishId: editing._id, ...w });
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
    </div>
  );
}

function WishCard({
  item,
  priority,
  onGive,
  onEdit,
  onDelete,
}: {
  item: Item;
  /** Cadeau commun pas encore financé : « urgent » quand la personne n'a encore rien de bouclé. */
  priority: "urgent" | "soft" | null;
  onGive: (mode: "solo" | "group" | "join") => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const claim = item.claim;
  const takenByOther = claim && !claim.iParticipate && (claim.mode === "solo" || claim.remaining <= 0);

  return (
    <article
      className={`card relative flex h-full flex-col overflow-hidden p-6 transition-opacity ${takenByOther ? "opacity-70" : ""} ${
        priority === "urgent" ? "shadow-[0_0_0_3px_var(--color-red)]" : priority === "soft" ? "shadow-[0_0_0_2px_var(--color-gold)]" : ""
      }`}
    >
      {claim && <Ribbon done={claim.mode === "solo" || claim.remaining <= 0} />}
      <div className="flex items-start gap-4 pr-8">
        {item.image && <WishThumb src={item.image} size={76} />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {priority && item.claim && (
              <span className={`chip ${priority === "urgent" ? "bg-red text-snow" : "bg-gold-soft text-ink"}`}>
                <Users size={11} aria-hidden /> {priority === "urgent" ? "En priorité" : "À compléter"} · reste {money(item.claim.remaining)}
              </span>
            )}
            {item.favorite && (
              <span className="chip bg-red-soft text-red-2">
                <Heart size={11} className="fill-red-2" aria-hidden /> Coup de cœur
              </span>
            )}
            {item.isSurprise && (
              <span className="chip bg-gold-soft text-ink">
                <Sparkles size={11} aria-hidden /> Surprise de {item.addedBy?.name}
              </span>
            )}
          </div>
          <h4 className={`mt-2 font-display text-2xl leading-tight ${takenByOther ? "line-through decoration-1" : ""}`}>{item.title}</h4>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            {item.price !== undefined && <span className="tabular font-mono">≈ {money(item.price)}</span>}
            {item.url && (
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="link-underline inline-flex items-center gap-1 text-ink">
                {domainOf(item.url)} <ArrowUpRight size={13} aria-hidden />
                <span className="sr-only">(nouvel onglet)</span>
              </a>
            )}
          </div>
          {item.note && <p className="mt-2 text-sm text-ink/80">{item.note}</p>}
        </div>
      </div>

      {item.archived && (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-gold-soft/70 p-3 text-sm">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
          Retirée de sa liste depuis. Vérifie avant d’acheter, ou désiste-toi.
        </p>
      )}

      <div className="mt-auto pt-5">
        <ClaimArea item={item} onGive={onGive} priority={priority !== null} />
        {item.canEdit && (
          <div className="mt-3 flex gap-1 border-t border-[var(--line)] pt-3">
            <button type="button" className="btn btn-sm text-ink/60 hover:text-ink" onClick={onEdit}>
              <Pencil size={14} aria-hidden /> Modifier
            </button>
            <button type="button" className="btn btn-sm text-ink/60 hover:text-red" onClick={onDelete}>
              <Trash2 size={14} aria-hidden /> Retirer
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function Ribbon({ done }: { done: boolean }) {
  return (
    <span aria-hidden className="pointer-events-none absolute -right-px -top-px h-16 w-16 overflow-hidden rounded-tr-[22px]">
      <motion.span
        initial={{ x: 40, y: -40 }}
        animate={{ x: 0, y: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
        className={`absolute right-[-26px] top-[14px] block h-5 w-28 rotate-45 ${done ? "bg-red" : "bg-gold"}`}
      />
    </span>
  );
}

function ClaimArea({ item, onGive, priority = false }: { item: Item; onGive: (mode: "solo" | "group" | "join") => void; priority?: boolean }) {
  const claim = item.claim;
  const setPurchased = useMutation(api.claims.setPurchased);
  const leave = useMutation(api.claims.leave);
  const becomeBuyer = useMutation(api.claims.becomeBuyer);
  const { people: buyers, recipientId } = useContext(BuyersContext);
  const [choosing, setChoosing] = useState(false);
  const toast = useToast();

  if (!claim) {
    if (item.archived) return null;
    return (
      <div className="grid grid-cols-2 gap-2" data-tour="claim">
        <button type="button" className="btn btn-ink" onClick={() => onGive("solo")}>
          <Gift size={16} aria-hidden /> Je l’offre
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onGive("group")}>
          <Users size={16} aria-hidden /> À plusieurs
        </button>
      </div>
    );
  }

  const leaveIt = async () => {
    try {
      await leave({ claimId: claim._id });
      toast("C’est noté, tu t’es retiré");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  const purchasedToggle = claim.isBuyer && (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
      <input
        type="checkbox"
        className="h-5 w-5 accent-[var(--color-moss)]"
        checked={claim.purchased}
        onChange={(e) => setPurchased({ claimId: claim._id, purchased: e.target.checked })}
      />
      Acheté
    </label>
  );

  const chooseBuyer = async (buyerId: Id<"users">) => {
    try {
      await becomeBuyer({ claimId: claim._id, buyerId });
      const who = buyers.find((p) => p._id === buyerId);
      toast(who?.isMe ? "C’est noté : c’est toi qui achètes" : `C’est noté : ${who?.name ?? "il"} achète, les autres sont prévenus`);
      setChoosing(false);
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };
  const picker = (help: string) =>
    choosing && (
      <div className="w-full border-t border-[var(--line)] pt-2">
        <p className="text-xs text-muted">{help}</p>
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Choisir qui achète">
          {buyers
            .filter((p) => p._id !== claim.buyer._id)
            .map((p) => (
              <li key={p._id}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => chooseBuyer(p._id)}>
                  <Avatar person={p} size={20} /> {p.isMe ? "Moi" : p._id === recipientId ? `${p.name} (le destinataire)` : p.name}
                </button>
              </li>
            ))}
        </ul>
      </div>
    );

  if (claim.mode === "solo") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper p-3 pl-4">
        <p className="flex items-center gap-2 text-sm">
          {claim.isBuyer ? (
            <>
              <Check size={16} className="text-moss" aria-hidden /> <strong>Tu l’offres</strong>
              {claim.price !== undefined && <span className="text-muted">· {money(claim.price)}</span>}
            </>
          ) : (
            <>
              <Avatar person={claim.buyer} size={22} /> Offert par <strong>{claim.buyer.name}</strong>
            </>
          )}
        </p>
        {claim.isBuyer && (
          <div className="flex items-center gap-3">
            {purchasedToggle}
            {!claim.purchased && (
              <button type="button" className="btn btn-sm text-ink/60 hover:text-ink" aria-expanded={choosing} onClick={() => setChoosing((c) => !c)}>
                Quelqu’un d’autre l’achète
              </button>
            )}
            <button type="button" className="btn btn-sm text-ink/60 hover:text-red" onClick={leaveIt}>
              Me retirer
            </button>
          </div>
        )}
        {claim.isBuyer && picker("Tu paies tout, mais qui va l’acheter ? Tu lui devras le prix du cadeau.")}
      </div>
    );
  }

  const open = claim.price === undefined; // cagnotte libre : pas de prix, pas de plafond
  const price = claim.price ?? 0;
  const pct = price > 0 ? Math.min(100, (claim.collected / price) * 100) : 0;
  const mine = claim.shares.find((s) => s.isMe);
  const owedToMe = claim.isBuyer ? claim.shares.filter((s) => !s.isBuyer && !s.settled).reduce((t, s) => t + s.amount, 0) : 0;
  const someoneSettled = claim.shares.some((s) => !s.isBuyer && s.settled);
  const takeOver = async () => {
    try {
      await becomeBuyer({ claimId: claim._id });
      toast("C’est noté : c’est toi qui achètes, les autres sont prévenus");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };
  // Dans le cadeau (acheteur ou une part) : on peut dire qui achète vraiment.
  const canChoose = (claim.isBuyer || !!mine) && (!claim.purchased || claim.isBuyer) && !someoneSettled;

  return (
    <div className="rounded-2xl bg-paper p-4">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{open ? "Cagnotte libre" : "Cadeau commun"}</span>
        <span className="tabular font-mono text-muted">{open ? `${money(claim.collected)} réunis` : `${money(claim.collected)} / ${money(price)}`}</span>
      </div>
      {!open && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Financement">
          <motion.div className="h-full rounded-full bg-gold" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} />
        </div>
      )}
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {claim.shares.map((s) => (
          <li key={s._id} className="flex items-center gap-1.5">
            <Avatar person={s.user} size={22} />
            <span className={s.isMe ? "font-semibold" : ""}>{s.isMe ? "Toi" : s.user.name}</span>
            <span className="tabular font-mono text-muted">{money(s.amount)}</span>
            {s.isBuyer && <span className="chip bg-ink px-1.5 py-0 text-[0.65rem] text-snow">achète</span>}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-snow px-3 py-2 text-sm" data-testid="buyer-line">
        <p className="flex items-center gap-2">
          <ShoppingBag size={16} className="shrink-0 text-gold" aria-hidden />
          {claim.isBuyer ? (
            <span>
              <strong>C’est toi qui achètes.</strong>{" "}
              {owedToMe > 0 ? <>Les autres te remboursent {money(owedToMe)}.</> : <>Les autres te rembourseront leur part.</>}
            </span>
          ) : (
            <span>
              <strong>{claim.buyer.name} achète le cadeau.</strong>{" "}
              {mine && !mine.settled && <>Tu lui rembourseras {money(mine.amount)}.</>}
              {mine?.settled && <>Ta part est remboursée.</>}
            </span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-1">
          {!claim.isBuyer && !claim.purchased && !someoneSettled && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={takeOver}>
              C’est moi qui l’achète
            </button>
          )}
          {canChoose && (
            <button type="button" className="btn btn-sm text-ink/60 hover:text-ink" aria-expanded={choosing} onClick={() => setChoosing((c) => !c)}>
              {claim.isBuyer ? "C’est quelqu’un d’autre" : "Changer"}
            </button>
          )}
        </div>
        {picker("Qui achète ou récupère l’argent ? C’est à cette personne que les autres rembourseront.")}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        {open ? <span className="text-sm text-muted">Chacun met ce qu’il veut</span> : claim.remaining > 0 ? <span className="text-sm text-red-2">Reste {money(claim.remaining)}</span> : <span className="flex items-center gap-1 text-sm text-moss"><Check size={15} aria-hidden /> Financé</span>}
        <div className="flex flex-wrap items-center gap-2">
          {purchasedToggle}
          {mine ? (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onGive("join")}>
                Ma part
              </button>
              <button type="button" className="btn btn-sm text-ink/60 hover:text-red" onClick={leaveIt}>
                Me retirer
              </button>
            </>
          ) : (
            <>
              {(open || claim.remaining > 0) && (
                <button type="button" className={`btn ${priority ? "btn-primary" : "btn-ink btn-sm"}`} onClick={() => onGive("join")}>
                  Participer
                </button>
              )}
              {claim.isBuyer && (
                <button type="button" className="btn btn-sm text-ink/60 hover:text-red" onClick={leaveIt}>
                  Me retirer
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function GiveSheet({ item, mode, recipient, onClose }: { item: Item; mode: "solo" | "group" | "join"; recipient: string; onClose: () => void }) {
  const takeSolo = useMutation(api.claims.takeSolo);
  const startGroup = useMutation(api.claims.startGroup);
  const setShare = useMutation(api.claims.setShare);
  const toast = useToast();
  const claim = item.claim;
  const mine = claim?.shares.find((s) => s.isMe);
  const [price, setPrice] = useState(item.price !== undefined ? String(item.price).replace(".", ",") : "");
  const [amount, setAmount] = useState(mine ? String(mine.amount).replace(".", ",") : "");
  const [busy, setBusy] = useState(false);

  const maxForMe = claim ? claim.remaining + (mine?.amount ?? 0) : undefined;
  const parsedPrice = parseAmount(price);

  const title = mode === "solo" ? "Je l’offre" : mode === "group" ? "Lancer un cadeau commun" : mine ? "Ma part" : "Participer";
  const description =
    mode === "solo"
      ? `Tu t’occupes seul de « ${item.title} ». Les autres le verront comme réservé, ${recipient} non.`
      : mode === "group"
        ? `Tu achètes « ${item.title} » et les autres te remboursent leur part. On suit tout dans ta hotte.`
        : `${claim?.buyer.name} achète « ${item.title} ». Tu lui rembourseras ta part.`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "solo") {
        await takeSolo({ wishId: item._id, price: parsedPrice });
        toast(`« ${item.title} » est pour toi !`);
      } else if (mode === "group") {
        await startGroup({ wishId: item._id, price: parsedPrice, myAmount: parseAmount(amount) ?? 0 });
        toast("Cadeau commun lancé");
      } else if (claim) {
        await setShare({ claimId: claim._id, amount: parseAmount(amount) ?? 0 });
        toast(mine ? "Ta part est mise à jour" : "Tu participes !");
      }
      onClose();
    } catch (err) {
      toast(errorMessage(err), "error");
      setBusy(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title={title} description={description}>
      <form className="grid gap-5" onSubmit={submit}>
        {(mode === "solo" || mode === "group") && (
          <label className="field">
            <span>
              Prix réel{" "}
              <span className="font-normal text-muted">{mode === "solo" ? "(facultatif, pour ton budget)" : "(laisse vide pour une cagnotte libre)"}</span>
            </span>
            <MoneyInput value={price} onChange={setPrice} autoFocus />
          </label>
        )}
        {mode !== "solo" && (
          <div className="field">
            <label htmlFor="share-amount" className="text-[0.85rem] font-semibold text-ink-2">
              Ta part
            </label>
            <MoneyInput id="share-amount" value={amount} onChange={setAmount} required autoFocus={mode === "join"} />
            <div className="flex flex-wrap gap-2">
              {mode === "group" && parsedPrice
                ? [2, 3, 4].map((n) => (
                    <button key={n} type="button" className="btn btn-ghost btn-sm" onClick={() => setAmount(String(Math.round((parsedPrice / n) * 100) / 100).replace(".", ","))}>
                      1/{n} · {money(parsedPrice / n)}
                    </button>
                  ))
                : null}
              {mode === "join" && maxForMe !== undefined && maxForMe > 0 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAmount(String(maxForMe).replace(".", ","))}>
                  Compléter · {money(maxForMe)}
                </button>
              )}
            </div>
          </div>
        )}
        <button className="btn btn-primary h-13 text-base" disabled={busy}>
          {mode === "solo" ? "C’est moi qui l’offre" : mode === "group" ? "Lancer le cadeau commun" : "Valider ma part"}
        </button>
      </form>
    </Sheet>
  );
}

function MoneyInput({ value, onChange, id, required, autoFocus }: { value: string; onChange: (v: string) => void; id?: string; required?: boolean; autoFocus?: boolean }) {
  return (
    <div className="relative">
      <input id={id} className="input pr-9 font-mono text-lg" value={value} onChange={(e) => onChange(e.target.value)} inputMode="decimal" placeholder="0" required={required} autoFocus={autoFocus} />
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden>
        €
      </span>
    </div>
  );
}
