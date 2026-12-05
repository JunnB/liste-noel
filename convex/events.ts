import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import {
  cleanText,
  currentUserId,
  deleteClaim,
  deleteWish,
  fail,
  getPublicUser,
  isSurprise,
  membership,
  nameOf,
  notify,
  requireMember,
  requireUser,
} from "./lib";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode() {
  let s = "";
  for (let i = 0; i < 6; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return `${s.slice(0, 3)}-${s.slice(3)}`;
}

export function normalizeCode(raw: string) {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.length === 6 ? `${s.slice(0, 3)}-${s.slice(3)}` : s;
}

/** Le prochain 24 décembre, à midi UTC. */
export function nextChristmasEve(now: number) {
  const d = new Date(now);
  let year = d.getUTCFullYear();
  if (now > Date.UTC(year, 11, 25, 23)) year += 1;
  return Date.UTC(year, 11, 24, 12);
}

export async function uniqueCode(ctx: MutationCtx) {
  for (let i = 0; i < 20; i++) {
    const code = randomCode();
    const taken = await ctx.db
      .query("events")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    if (!taken) return code;
  }
  fail("Impossible de générer un code, réessaie.");
}

export const create = mutation({
  args: { title: v.string(), date: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const title = cleanText(args.title, 60);
    if (!title) fail("Donne un nom à ton Noël.");
    const eventId = await ctx.db.insert("events", {
      title,
      ownerId: userId,
      code: await uniqueCode(ctx),
      date: args.date ?? nextChristmasEve(Date.now()),
    });
    await ctx.db.insert("members", { eventId, userId });
    return eventId;
  },
});

export const update = mutation({
  args: {
    eventId: v.id("events"),
    title: v.optional(v.string()),
    note: v.optional(v.string()),
    date: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { userId, event } = await requireMember(ctx, args.eventId);
    if (event.ownerId !== userId) fail("Seul l'organisateur peut modifier l'événement.");
    const patch: { title?: string; note?: string; date?: number } = {};
    if (args.title !== undefined) {
      const t = cleanText(args.title, 60);
      if (!t) fail("Le nom ne peut pas être vide.");
      patch.title = t;
    }
    if (args.note !== undefined) patch.note = cleanText(args.note, 280);
    if (args.date !== undefined) patch.date = args.date;
    await ctx.db.patch("events", args.eventId, patch);
  },
});

/** Mes événements, avec de quoi afficher une carte de synthèse. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const memberships = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const out = [];
    for (const m of memberships) {
      const event = await ctx.db.get("events", m.eventId);
      if (!event) continue;
      const members = await ctx.db
        .query("members")
        .withIndex("by_event", (q) => q.eq("eventId", event._id))
        .collect();
      const people = await Promise.all(members.map((x) => getPublicUser(ctx, x.userId)));
      const wishes = await ctx.db
        .query("wishes")
        .withIndex("by_event", (q) => q.eq("eventId", event._id))
        .collect();
      const myWishes = wishes.filter((w) => w.ownerId === userId && !isSurprise(w));
      const othersWishes = wishes.filter((w) => w.ownerId !== userId);
      const claims = await ctx.db
        .query("claims")
        .withIndex("by_event", (q) => q.eq("eventId", event._id))
        .collect();
      const claimedWishIds = new Set(claims.map((c) => c.wishId));
      out.push({
        _id: event._id,
        title: event.title,
        date: event.date,
        isOwner: event.ownerId === userId,
        people,
        myWishCount: myWishes.length,
        othersWishCount: othersWishes.length,
        othersClaimedCount: othersWishes.filter((w) => claimedWishIds.has(w._id)).length,
      });
    }
    return out.sort((a, b) => a.date - b.date);
  },
});

/** Détail d'un événement : infos, membres et taille de chaque liste. */
export const get = query({
  args: { eventId: v.id("events") },
  handler: async (ctx, { eventId }) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return null;
    const event = await ctx.db.get("events", eventId);
    if (!event) return null;
    if (!(await membership(ctx, eventId, userId))) return null;
    const members = await ctx.db
      .query("members")
      .withIndex("by_event", (q) => q.eq("eventId", eventId))
      .collect();
    const wishes = await ctx.db
      .query("wishes")
      .withIndex("by_event", (q) => q.eq("eventId", eventId))
      .collect();
    const claims = await ctx.db
      .query("claims")
      .withIndex("by_event", (q) => q.eq("eventId", eventId))
      .collect();
    const claimedWishIds = new Set(claims.map((c) => c.wishId));
    const shares = await ctx.db
      .query("shares")
      .withIndex("by_event", (q) => q.eq("eventId", eventId))
      .collect();
    const funded = new Map<string, number>();
    for (const s of shares) funded.set(s.claimId, (funded.get(s.claimId) ?? 0) + s.amount);
    const claimByWish = new Map(claims.map((c) => [c.wishId as string, c]));
    // Un cadeau commun lancé mais pas encore financé.
    const isPartial = (c: (typeof claims)[number]) => c.mode === "group" && (c.price ?? 0) - (funded.get(c._id) ?? 0) > 0.001;
    const people = await Promise.all(
      members.map(async (m) => {
        const u = await getPublicUser(ctx, m.userId);
        const doc = await ctx.db.get("users", m.userId);
        const theirs = wishes.filter((w) => w.ownerId === m.userId && !w.archived);
        const isMe = m.userId === userId;
        // Pour soi : seulement ses propres envies, sans aucune info de réservation.
        const visible = isMe ? theirs.filter((w) => !isSurprise(w)) : theirs;
        return {
          ...u,
          isMe,
          isChild: doc?.managedBy !== undefined,
          managedByMe: doc?.managedBy === userId,
          myListCount: doc?.managedBy === userId ? theirs.filter((w) => !isSurprise(w)).length : null,
          isOwner: m.userId === event.ownerId,
          wishCount: visible.length,
          claimedCount: isMe ? null : visible.filter((w) => claimedWishIds.has(w._id)).length,
          // Jamais pour soi : on ne doit pas deviner qu'un cadeau commun se prépare.
          ...(() => {
            if (isMe) return { toComplete: null, urgent: false };
            const mine = visible.map((w) => claimByWish.get(w._id)).filter((c) => c !== undefined);
            const toComplete = mine.filter(isPartial).length;
            return { toComplete, urgent: toComplete > 0 && mine.every(isPartial) };
          })(),
          joinedAt: m._creationTime,
        };
      }),
    );
    people.sort((a, b) => Number(b.isMe) - Number(a.isMe) || a.joinedAt - b.joinedAt);
    return {
      _id: event._id,
      title: event.title,
      note: event.note,
      date: event.date,
      code: event.code,
      isOwner: event.ownerId === userId,
      people,
    };
  },
});

/** Aperçu public d'une invitation (avant de rejoindre). */
export const preview = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const event = await ctx.db
      .query("events")
      .withIndex("by_code", (q) => q.eq("code", normalizeCode(code)))
      .unique();
    if (!event) return null;
    const userId = await currentUserId(ctx);
    const members = await ctx.db
      .query("members")
      .withIndex("by_event", (q) => q.eq("eventId", event._id))
      .collect();
    const owner = await getPublicUser(ctx, event.ownerId);
    const firstNames = await Promise.all(
      members.slice(0, 6).map((m) => getPublicUser(ctx, m.userId)),
    );
    return {
      _id: event._id,
      title: event.title,
      date: event.date,
      owner: { name: owner.name, hue: owner.hue },
      people: firstNames.map((p) => ({ name: p.name, hue: p.hue })),
      memberCount: members.length,
      alreadyMember: userId !== null && members.some((m) => m.userId === userId),
    };
  },
});

export const join = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const userId = await requireUser(ctx);
    const event = await ctx.db
      .query("events")
      .withIndex("by_code", (q) => q.eq("code", normalizeCode(code)))
      .unique();
    if (!event) fail("Ce code ne correspond à aucun Noël. Vérifie-le auprès de l'organisateur.");
    if (!(await membership(ctx, event._id, userId))) {
      const members = await ctx.db
        .query("members")
        .withIndex("by_event", (q) => q.eq("eventId", event._id))
        .collect();
      await ctx.db.insert("members", { eventId: event._id, userId });
      await notify(
        ctx,
        members.map((m) => m.userId),
        {
          actor: userId,
          eventId: event._id,
          kind: "member_joined",
          text: `${await nameOf(ctx, userId)} a rejoint « ${event.title} ».`,
          link: `/noel/${event._id}?vue=offrir&pour=${userId}`,
        },
      );
    }
    return event._id;
  },
});

/** Quitter un événement : retire ma liste et mes participations. */
export const leave = mutation({
  args: { eventId: v.id("events") },
  handler: async (ctx, { eventId }) => {
    const { userId, event } = await requireMember(ctx, eventId);
    if (event.ownerId === userId) fail("L'organisateur ne peut pas quitter son événement. Il peut le supprimer.");
    // Les listes des enfants dont je m'occupe partent avec moi.
    const kids = await ctx.db
      .query("users")
      .withIndex("by_manager", (q) => q.eq("managedBy", userId))
      .collect();
    for (const k of kids) if (await membership(ctx, eventId, k._id)) await removeUserFromEvent(ctx, eventId, k._id);
    await removeUserFromEvent(ctx, eventId, userId);
  },
});

export const remove = mutation({
  args: { eventId: v.id("events") },
  handler: async (ctx, { eventId }) => {
    const { userId, event } = await requireMember(ctx, eventId);
    if (event.ownerId !== userId) fail("Seul l'organisateur peut supprimer l'événement.");
    const wishes = await ctx.db
      .query("wishes")
      .withIndex("by_event", (q) => q.eq("eventId", eventId))
      .collect();
    for (const w of wishes) await deleteWish(ctx, w._id);
    const members = await ctx.db
      .query("members")
      .withIndex("by_event", (q) => q.eq("eventId", eventId))
      .collect();
    for (const m of members) await ctx.db.delete("members", m._id);
    await ctx.db.delete("events", eventId);
  },
});

export async function removeUserFromEvent(ctx: MutationCtx, eventId: Id<"events">, userId: Id<"users">) {
  const wishes = await ctx.db
    .query("wishes")
    .withIndex("by_event", (q) => q.eq("eventId", eventId))
    .collect();
  for (const w of wishes) {
    if (w.ownerId === userId || (isSurprise(w) && w.addedBy === userId)) await deleteWish(ctx, w._id);
  }
  const claims = await ctx.db
    .query("claims")
    .withIndex("by_event", (q) => q.eq("eventId", eventId))
    .collect();
  for (const c of claims) {
    const shares = await ctx.db
      .query("shares")
      .withIndex("by_claim", (q) => q.eq("claimId", c._id))
      .collect();
    const others = shares.filter((s) => s.userId !== userId);
    if (c.buyerId === userId) {
      if (c.mode === "solo" || others.length === 0) {
        await deleteClaim(ctx, c._id);
        continue;
      }
      // Le premier autre participant devient l'acheteur.
      const next = others.sort((a, b) => a._creationTime - b._creationTime)[0];
      await ctx.db.patch("claims", c._id, { buyerId: next.userId });
      for (const s of others) {
        await ctx.db.patch("shares", s._id, { settled: s._id === next._id });
      }
    }
    for (const s of shares) if (s.userId === userId) await ctx.db.delete("shares", s._id);
  }
  const m = await membership(ctx, eventId, userId);
  if (m) await ctx.db.delete("members", m._id);
}
