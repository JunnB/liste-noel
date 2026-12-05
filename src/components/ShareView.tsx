"use client";

import { useMutation, useQuery } from "convex/react";
import { Check, Share2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { domainOf, errorMessage } from "@/lib/format";
import { sharedLink, sharedTitle } from "@/lib/share";
import { Avatar } from "./Avatar";
import { PageLoader } from "./RequireAuth";
import { TopBar } from "./TopBar";
import { useToast } from "./Toast";
import { WishForm, type WishInput } from "./event/WishForm";

const LAST_KEY = "partage:derniere-liste";

/**
 * Arrivée depuis le bouton « Partager » du téléphone (ou un lien
 * /partager?url=…) : l'envie est pré-remplie, on choisit la liste.
 */
export function ShareView() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const destinations = useQuery(api.wishes.destinations);
  const add = useMutation(api.wishes.add);

  const initial = useMemo(() => {
    const url = sharedLink(params.get("url"), params.get("text"));
    return { url, title: sharedTitle(params.get("title"), params.get("text"), url) };
  }, [params]);

  const [eventId, setEventId] = useState<Id<"events"> | null>(null);
  const [ownerId, setOwnerId] = useState<Id<"users"> | null>(null);

  // Par défaut : la dernière liste utilisée (souvent la même plusieurs fois de suite).
  useEffect(() => {
    if (!destinations || eventId) return;
    let last: { eventId?: string; ownerId?: string } = {};
    try {
      last = JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}");
    } catch {}
    const ev = destinations.find((d) => d._id === last.eventId) ?? destinations[0];
    if (!ev) return;
    setEventId(ev._id);
    setOwnerId((ev.lists.find((l) => l._id === last.ownerId) ?? ev.lists[0])._id);
  }, [destinations, eventId]);

  if (destinations === undefined || destinations === null) {
    return (
      <>
        <TopBar />
        <PageLoader />
      </>
    );
  }

  const event = destinations.find((d) => d._id === eventId);
  const owner = event?.lists.find((l) => l._id === ownerId);

  const submit = async (w: WishInput) => {
    if (!event || !owner) return false;
    try {
      await add(owner.isMe ? { eventId: event._id, ...w } : { eventId: event._id, ownerId: owner._id, surprise: false, ...w });
      try {
        localStorage.setItem(LAST_KEY, JSON.stringify({ eventId: event._id, ownerId: owner._id }));
      } catch {}
      toast(owner.isMe ? "Ajouté à ta liste" : `Ajouté à la liste de ${owner.name}`);
      router.replace(owner.isMe ? `/noel/${event._id}` : `/noel/${event._id}?liste=${owner._id}`);
      return true;
    } catch (e) {
      toast(errorMessage(e), "error");
      return false;
    }
  };

  return (
    <>
      <TopBar />
      <main id="contenu" className="mx-auto w-full max-w-xl px-4 pb-24 pt-6 sm:px-6">
        <p className="eyebrow flex items-center gap-2 text-muted">
          <Share2 size={14} aria-hidden /> {initial.url ? `Depuis ${domainOf(initial.url)}` : "Nouvelle envie"}
        </p>
        <h1 className="display-lg mt-2">
          Ajouter à <em>une liste</em>
        </h1>

        {destinations.length === 0 ? (
          <div className="mt-8 rounded-[24px] bg-card p-6 shadow-[0_0_0_1px_var(--line)]">
            <p className="font-semibold">Tu ne fais encore partie d’aucun Noël.</p>
            <p className="mt-1 text-sm text-muted">Crée-en un ou rejoins celui de ta famille, puis repartage la page.</p>
            <Link href="/" className="btn btn-primary mt-4">
              Mes Noëls
            </Link>
          </div>
        ) : (
          <>
            {destinations.length > 1 && (
              <label className="field mt-8">
                <span>Noël</span>
                <select
                  className="input"
                  value={eventId ?? ""}
                  onChange={(e) => {
                    const ev = destinations.find((d) => d._id === e.target.value);
                    setEventId(ev?._id ?? null);
                    setOwnerId(ev?.lists[0]._id ?? null);
                  }}
                >
                  {destinations.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {event && event.lists.length > 1 && (
              <fieldset className="mt-6">
                <legend className="mb-2 text-[0.85rem] font-semibold text-ink-2">Sur la liste de</legend>
                <div className="flex flex-wrap gap-2">
                  {event.lists.map((l) => {
                    const on = l._id === ownerId;
                    return (
                      <button
                        key={l._id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setOwnerId(l._id)}
                        className={`flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-sm font-semibold transition-colors ${
                          on ? "bg-ink text-snow" : "bg-card text-ink shadow-[0_0_0_1px_var(--line)] hover:shadow-[0_0_0_1.5px_var(--line-strong)]"
                        }`}
                      >
                        <Avatar person={l} size={30} />
                        {l.isMe ? "Moi" : l.name}
                        {on && <Check size={15} aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}

            <div className="mt-8">
              <WishForm
                key={`${eventId}-${ownerId}`}
                initial={{ title: initial.title, url: initial.url }}
                submitLabel={owner && !owner.isMe ? `Ajouter à la liste de ${owner.name}` : "Ajouter à ma liste"}
                onSubmit={submit}
              />
            </div>
          </>
        )}
      </main>
    </>
  );
}
