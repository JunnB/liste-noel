import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import {
  cents,
  cleanPrice,
  cleanText,
  cleanUrl,
  currentUserId,
  deleteWish,
  fail,
  getPublicUser,
  membership,
  requireMember,
  requireUser,
} from "./lib";

const wishFields = {
  title: v.string(),
  url: v.optional(v.string()),
  price: v.optional(v.number()),
  note: v.optional(v.string()),
  favorite: v.optional(v.boolean()),
};

function cleanWish(args: {
  title: string;
  url?: string;
  price?: number;
  note?: string;
  favorite?: boolean;
}) {
  const title = cleanText(args.title, 120);
  if (!title) fail("Donne un nom à cette envie.");
  return {
    title,
    url: cleanUrl(args.url),
    price: cleanPrice(args.price),
    note: cleanText(args.note, 400),
    favorite: args.favorite ?? false,
  };
}

/** Ma liste, telle que je l'ai écrite. Aucune info sur qui offre quoi. */
export const myList = query({
  args: { eventId: v.id("events") },
  handler: async (ctx, { eventId }) => {
    const userId = await currentUserId(ctx);
    if (userId === null || !(await membership(ctx, eventId, userId))) return null;
    const wishes = await ctx.db
      .query("wishes")
      .withIndex("by_event_owner", (q) => q.eq("eventId", eventId).eq("ownerId", userId))
      .collect();
    return wishes
      .filter((w) => w.addedBy === userId && !w.archived)
      .map((w) => ({
        _id: w._id,
        title: w.title,
        url: w.url,
        price: w.price,
        note: w.note,
        favorite: w.favorite ?? false,
        _creationTime: w._creationTime,
      }))
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a._creationTime - b._creationTime);
  },
});

async function claimView(ctx: QueryCtx, wish: Doc<"wishes">, me: Id<"users">) {
  const claim = await ctx.db
    .query("claims")
    .withIndex("by_wish", (q) => q.eq("wishId", wish._id))
    .first();
  if (!claim) return null;
  const shares = await ctx.db
    .query("shares")
    .withIndex("by_claim", (q) => q.eq("claimId", claim._id))
    .collect();
  const shareViews = await Promise.all(
    shares
      .sort((a, b) => a._creationTime - b._creationTime)
      .map(async (s) => ({
        _id: s._id,
        user: await getPublicUser(ctx, s.userId),
        amount: s.amount,
        settled: s.settled,
        isMe: s.userId === me,
        isBuyer: s.userId === claim.buyerId,
      })),
  );
  const collected = cents(shares.reduce((t, s) => t + s.amount, 0));
  const price = claim.price;
  return {
    _id: claim._id,
    mode: claim.mode,
    buyer: await getPublicUser(ctx, claim.buyerId),
    isBuyer: claim.buyerId === me,
    price,
    purchased: claim.purchased,
    shares: shareViews,
    collected,
    remaining: claim.mode === "group" && price !== undefined ? Math.max(0, cents(price - collected)) : 0,
    iParticipate: claim.buyerId === me || shares.some((s) => s.userId === me),
  };
}

/** La liste d'un proche, avec l'état des réservations. Jamais la sienne. */
export const theirList = query({
  args: { eventId: v.id("events"), ownerId: v.id("users") },
  handler: async (ctx, { eventId, ownerId }) => {
    const userId = await currentUserId(ctx);
    if (userId === null || !(await membership(ctx, eventId, userId))) return null;
    if (ownerId === userId) return null;
    if (!(await membership(ctx, eventId, ownerId))) return null;
    const wishes = await ctx.db
      .query("wishes")
      .withIndex("by_event_owner", (q) => q.eq("eventId", eventId).eq("ownerId", ownerId))
      .collect();
    const items = await Promise.all(
      wishes.map(async (w) => ({
        _id: w._id,
        title: w.title,
        url: w.url,
        price: w.price,
        note: w.note,
        favorite: w.favorite ?? false,
        isSurprise: w.addedBy !== ownerId,
        addedBy: w.addedBy !== ownerId ? await getPublicUser(ctx, w.addedBy) : null,
        canEdit: w.addedBy === userId,
        archived: w.archived ?? false,
        claim: await claimView(ctx, w, userId),
        _creationTime: w._creationTime,
      })),
    );
    const visibleItems = items.filter((i) => !i.archived || i.claim !== null);
    // Les envies encore libres d'abord, les coups de cœur en tête.
    const rank = (i: (typeof items)[number]) =>
      i.claim === null ? 0 : i.claim.mode === "group" && i.claim.remaining > 0 ? 1 : 2;
    visibleItems.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        Number(b.favorite) - Number(a.favorite) ||
        a._creationTime - b._creationTime,
    );
    return { owner: await getPublicUser(ctx, ownerId), items: visibleItems };
  },
});

export const add = mutation({
  args: { eventId: v.id("events"), ownerId: v.optional(v.id("users")), ...wishFields },
  handler: async (ctx, { eventId, ownerId, ...fields }) => {
    const { userId } = await requireMember(ctx, eventId);
    const owner = ownerId ?? userId;
    if (owner !== userId && !(await membership(ctx, eventId, owner))) {
      fail("Cette personne ne fait pas partie de l'événement.");
    }
    const count = (
      await ctx.db
        .query("wishes")
        .withIndex("by_event_owner", (q) => q.eq("eventId", eventId).eq("ownerId", owner))
        .collect()
    ).length;
    if (count >= 100) fail("100 envies, c'est déjà une belle liste !");
    return await ctx.db.insert("wishes", {
      eventId,
      ownerId: owner,
      addedBy: userId,
      ...cleanWish(fields),
    });
  },
});

export const update = mutation({
  args: { wishId: v.id("wishes"), ...wishFields },
  handler: async (ctx, { wishId, ...fields }) => {
    const userId = await requireUser(ctx);
    const wish = await ctx.db.get("wishes", wishId);
    if (!wish) fail("Cette envie n'existe plus.");
    if (wish.addedBy !== userId) fail("Tu ne peux modifier que ce que tu as écrit.");
    await ctx.db.patch("wishes", wishId, cleanWish(fields));
  },
});

export const toggleFavorite = mutation({
  args: { wishId: v.id("wishes") },
  handler: async (ctx, { wishId }) => {
    const userId = await requireUser(ctx);
    const wish = await ctx.db.get("wishes", wishId);
    if (!wish || wish.addedBy !== userId) fail("Tu ne peux modifier que ce que tu as écrit.");
    await ctx.db.patch("wishes", wishId, { favorite: !wish.favorite });
  },
});

export const remove = mutation({
  args: { wishId: v.id("wishes") },
  handler: async (ctx, { wishId }) => {
    const userId = await requireUser(ctx);
    const wish = await ctx.db.get("wishes", wishId);
    if (!wish) return;
    if (wish.addedBy !== userId) fail("Tu ne peux supprimer que ce que tu as écrit.");
    const claim = await ctx.db
      .query("claims")
      .withIndex("by_wish", (q) => q.eq("wishId", wishId))
      .first();
    if (claim && wish.ownerId === userId) {
      // Quelqu'un s'en occupe peut-être déjà : on prévient sans rien dévoiler.
      await ctx.db.patch("wishes", wishId, { archived: true });
      return;
    }
    await deleteWish(ctx, wishId);
  },
});
