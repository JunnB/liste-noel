"use client";

import { useQuery } from "convex/react";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Avatar } from "../Avatar";

export type Destinations = NonNullable<ReturnType<typeof useDestinations>>;
export type Destination = { event: Destinations[number]; owner: Destinations[number]["lists"][number] };

const LAST_KEY = "partage:derniere-liste";

export function useDestinations() {
  return useQuery(api.wishes.destinations);
}

/** La dernière liste utilisée pour un partage, si elle existe encore. */
export function rememberedDestination(destinations: Destinations): Destination | null {
  let last: { eventId?: string; ownerId?: string } = {};
  try {
    last = JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}");
  } catch {}
  const event = destinations.find((d) => d._id === last.eventId);
  const owner = event?.lists.find((l) => l._id === last.ownerId);
  if (event && owner) return { event, owner };
  // Un seul choix possible : pas besoin de demander.
  if (destinations.length === 1 && destinations[0].lists.length === 1) return { event: destinations[0], owner: destinations[0].lists[0] };
  return null;
}

export function rememberDestination(d: Destination) {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify({ eventId: d.event._id, ownerId: d.owner._id }));
  } catch {}
}

export function listLabel(d: Destination) {
  return d.owner.isMe ? "ta liste" : `la liste de ${d.owner.name}`;
}

export function listHref(d: Destination) {
  return d.owner.isMe ? `/noel/${d.event._id}` : `/noel/${d.event._id}?liste=${d.owner._id}`;
}

export function addArgs(d: Destination) {
  return d.owner.isMe ? { eventId: d.event._id } : { eventId: d.event._id, ownerId: d.owner._id, surprise: false as const };
}

/** Choix du Noël (s'il y en a plusieurs) puis de la liste : moi ou un enfant. */
export function ListPicker({
  destinations,
  value,
  onChange,
}: {
  destinations: Destinations;
  value: Destination | null;
  onChange: (d: Destination) => void;
}) {
  const [eventId, setEventId] = useState<Id<"events"> | null>(value?.event._id ?? null);

  useEffect(() => {
    if (value) setEventId(value.event._id);
  }, [value]);

  // Par défaut : la dernière liste utilisée, sinon la mienne dans le premier Noël.
  useEffect(() => {
    if (value || destinations.length === 0) return;
    const d = rememberedDestination(destinations) ?? { event: destinations[0], owner: destinations[0].lists[0] };
    onChange(d);
  }, [destinations, value, onChange]);

  const event = destinations.find((d) => d._id === eventId);

  return (
    <div className="grid gap-6">
      {destinations.length > 1 && (
        <label className="field">
          <span>Noël</span>
          <select
            className="input"
            value={eventId ?? ""}
            onChange={(e) => {
              const ev = destinations.find((d) => d._id === e.target.value);
              if (ev) onChange({ event: ev, owner: ev.lists[0] });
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
        <fieldset>
          <legend className="mb-2 text-[0.85rem] font-semibold text-ink-2">Sur la liste de</legend>
          <div className="flex flex-wrap gap-2">
            {event.lists.map((l) => {
              const on = l._id === value?.owner._id;
              return (
                <button
                  key={l._id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange({ event, owner: l })}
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
    </div>
  );
}

export function NoEvent() {
  return (
    <div className="mt-8 rounded-[24px] bg-card p-6 shadow-[0_0_0_1px_var(--line)]">
      <p className="font-semibold">Tu ne fais encore partie d’aucun Noël.</p>
      <p className="mt-1 text-sm text-muted">Crée-en un ou rejoins celui de ta famille, puis repartage la page.</p>
      <a href="/" className="btn btn-primary mt-4">
        Mes Noëls
      </a>
    </div>
  );
}
