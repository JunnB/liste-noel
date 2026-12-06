import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

type Ctx = QueryCtx | MutationCtx;

export function fail(message: string): never {
  throw new ConvexError(message);
}

export async function currentUserId(ctx: Ctx): Promise<Id<"users"> | null> {
  return await getAuthUserId(ctx);
}

export async function requireUser(ctx: Ctx): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) fail("Connecte-toi pour continuer.");
  return userId;
}

export async function membership(
  ctx: Ctx,
  eventId: Id<"events">,
  userId: Id<"users">,
) {
  return await ctx.db
    .query("members")
    .withIndex("by_event_user", (q) => q.eq("eventId", eventId).eq("userId", userId))
    .unique();
}

export async function requireMember(ctx: Ctx, eventId: Id<"events">) {
  const userId = await requireUser(ctx);
  const event = await ctx.db.get("events", eventId);
  if (event === null) fail("Cet événement n'existe plus.");
  const member = await membership(ctx, eventId, userId);
  if (member === null) fail("Tu ne fais pas partie de cet événement.");
  return { userId, event };
}

export type PublicUser = { _id: Id<"users">; name: string; hue: number };

export function publicUser(user: Doc<"users"> | null): PublicUser | null {
  if (user === null) return null;
  return { _id: user._id, name: user.name ?? "Sans nom", hue: user.hue ?? 12 };
}

export async function getPublicUser(ctx: Ctx, userId: Id<"users">): Promise<PublicUser> {
  return (
    publicUser(await ctx.db.get("users", userId)) ?? {
      _id: userId,
      name: "Ancien membre",
      hue: 0,
    }
  );
}

/** Arrondi au centime, pour éviter 0.1 + 0.2. */
export function cents(n: number): number {
  return Math.round(n * 100) / 100;
}

export function cleanText(s: string | undefined, max: number): string | undefined {
  if (s === undefined) return undefined;
  const t = s.trim().replace(/\s+/g, " ");
  if (t.length === 0) return undefined;
  return t.slice(0, max);
}

export function cleanUrl(s: string | undefined): string | undefined {
  const t = s?.trim();
  if (!t) return undefined;
  const withScheme = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "http:" && u.protocol !== "https:") return undefined;
    return u.toString().slice(0, 2000);
  } catch {
    fail("Ce lien ne ressemble pas à une adresse web.");
  }
}

export function cleanPrice(n: number | undefined): number | undefined {
  if (n === undefined || Number.isNaN(n)) return undefined;
  if (n < 0) fail("Le prix ne peut pas être négatif.");
  if (n > 100000) fail("Ce prix semble un peu élevé…");
  return cents(n);
}

/** Supprime un claim et ses parts. */
export async function deleteClaim(ctx: MutationCtx, claimId: Id<"claims">) {
  const shares = await ctx.db
    .query("shares")
    .withIndex("by_claim", (q) => q.eq("claimId", claimId))
    .collect();
  for (const s of shares) await ctx.db.delete("shares", s._id);
  await ctx.db.delete("claims", claimId);
}

/** Supprime une envie, et tout ce qui s'y rattache. */
export async function deleteWish(ctx: MutationCtx, wishId: Id<"wishes">) {
  const claims = await ctx.db
    .query("claims")
    .withIndex("by_wish", (q) => q.eq("wishId", wishId))
    .collect();
  for (const c of claims) await deleteClaim(ctx, c._id);
  const wish = await ctx.db.get("wishes", wishId);
  if (wish?.photoId) await ctx.storage.delete(wish.photoId);
  await ctx.db.delete("wishes", wishId);
}

/** Une idée surprise : invisible pour le destinataire et pour le parent qui tient sa liste. */
export function isSurprise(wish: Doc<"wishes">): boolean {
  return wish.surprise ?? wish.addedBy !== wish.ownerId;
}

/** Puis-je tenir la liste de `ownerId` ? Oui pour la mienne, et pour celle d'un enfant dont je m'occupe. */
export async function canManageList(ctx: Ctx, userId: Id<"users">, ownerId: Id<"users">) {
  if (ownerId === userId) return true;
  const owner = await ctx.db.get("users", ownerId);
  return owner?.managedBy === userId;
}

/**
 * Prévient des proches. Ignore l'auteur de l'action et les profils enfants
 * (sans compte). Le texte est déjà rédigé : rien ici ne doit dévoiler à
 * quelqu'un ce qu'on lui offre, c'est à l'appelant de bien choisir les destinataires.
 */
export async function notify(
  ctx: MutationCtx,
  userIds: Iterable<Id<"users">>,
  n: { actor?: Id<"users">; hideFrom?: Id<"users">; eventId?: Id<"events">; kind: string; text: string; link?: string },
) {
  const seen = new Set<Id<"users">>();
  for (const userId of userIds) {
    // hideFrom : le destinataire du cadeau, qui ne doit rien en savoir (même s'il l'a acheté lui-même).
    if (seen.has(userId) || userId === n.actor || userId === n.hideFrom) continue;
    seen.add(userId);
    const user = await ctx.db.get("users", userId);
    if (!user || user.managedBy) continue;
    await ctx.db.insert("notifications", {
      userId,
      eventId: n.eventId,
      kind: n.kind,
      text: n.text,
      link: n.link,
      read: false,
    });
  }
}

export async function nameOf(ctx: Ctx, userId: Id<"users">) {
  return (await getPublicUser(ctx, userId)).name;
}

export function giveLink(eventId: Id<"events">, ownerId: Id<"users">) {
  return `/noel/${eventId}?vue=offrir&pour=${ownerId}`;
}

/** Tous ceux qui s'occupent d'un cadeau : l'acheteur et les participants. */
export async function claimPeople(ctx: Ctx, claim: Doc<"claims">) {
  const shares = await ctx.db
    .query("shares")
    .withIndex("by_claim", (q) => q.eq("claimId", claim._id))
    .collect();
  return [claim.buyerId, ...shares.map((s) => s.userId)];
}
