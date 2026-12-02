import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { removeUserFromEvent } from "./events";
import { cleanText, currentUserId, fail, membership, nameOf, notify, publicUser, requireMember, requireUser } from "./lib";

/** Les enfants dont je tiens la liste (tous Noëls confondus). */
export const mine = query({
  args: { eventId: v.optional(v.id("events")) },
  handler: async (ctx, { eventId }) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const kids = await ctx.db
      .query("users")
      .withIndex("by_manager", (q) => q.eq("managedBy", userId))
      .collect();
    return await Promise.all(
      kids.map(async (k) => ({
        ...publicUser(k)!,
        inEvent: eventId ? (await membership(ctx, eventId, k._id)) !== null : false,
      })),
    );
  },
});

async function requireMyChild(ctx: MutationCtx, childId: Id<"users">) {
  const userId = await requireUser(ctx);
  const child = await ctx.db.get("users", childId);
  if (!child || child.managedBy !== userId) fail("Tu ne t’occupes pas de cette liste.");
  return { userId, child };
}

async function announce(ctx: MutationCtx, eventId: Id<"events">, userId: Id<"users">, childId: Id<"users">) {
  const event = await ctx.db.get("events", eventId);
  const members = await ctx.db
    .query("members")
    .withIndex("by_event", (q) => q.eq("eventId", eventId))
    .collect();
  await notify(
    ctx,
    members.map((m) => m.userId),
    {
      actor: userId,
      eventId,
      kind: "child_added",
      text: `${await nameOf(ctx, userId)} a ajouté la liste de ${await nameOf(ctx, childId)} à « ${event?.title ?? "ce Noël"} ».`,
      link: `/noel/${eventId}?vue=offrir&pour=${childId}`,
    },
  );
}

/** Créer un profil enfant et l'ajouter à ce Noël. */
export const create = mutation({
  args: { eventId: v.id("events"), name: v.string() },
  handler: async (ctx, { eventId, name }) => {
    const { userId } = await requireMember(ctx, eventId);
    const clean = cleanText(name, 40);
    if (!clean) fail("Indique son prénom.");
    const kids = await ctx.db
      .query("users")
      .withIndex("by_manager", (q) => q.eq("managedBy", userId))
      .collect();
    if (kids.length >= 12) fail("12 enfants, c’est déjà une belle tribu !");
    const childId = await ctx.db.insert("users", {
      name: clean,
      hue: Math.floor(Math.random() * 360),
      managedBy: userId,
    });
    await ctx.db.insert("members", { eventId, userId: childId });
    await announce(ctx, eventId, userId, childId);
    return childId;
  },
});

/** Ajouter à ce Noël un enfant que j'ai déjà (créé pour un autre Noël). */
export const addToEvent = mutation({
  args: { eventId: v.id("events"), childId: v.id("users") },
  handler: async (ctx, { eventId, childId }) => {
    await requireMember(ctx, eventId);
    const { userId } = await requireMyChild(ctx, childId);
    if (await membership(ctx, eventId, childId)) return;
    await ctx.db.insert("members", { eventId, userId: childId });
    await announce(ctx, eventId, userId, childId);
  },
});

export const rename = mutation({
  args: { childId: v.id("users"), name: v.string() },
  handler: async (ctx, { childId, name }) => {
    await requireMyChild(ctx, childId);
    const clean = cleanText(name, 40);
    if (!clean) fail("Indique son prénom.");
    await ctx.db.patch("users", childId, { name: clean });
  },
});

/** Retirer la liste d'un enfant de ce Noël (le profil reste pour les autres Noëls). */
export const removeFromEvent = mutation({
  args: { eventId: v.id("events"), childId: v.id("users") },
  handler: async (ctx, { eventId, childId }) => {
    await requireMember(ctx, eventId);
    await requireMyChild(ctx, childId);
    await removeUserFromEvent(ctx, eventId, childId);
  },
});
