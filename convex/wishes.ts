import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import {
  canManageList,
  cents,
  claimPeople,
  cleanPrice,
  cleanText,
  cleanUrl,
  currentUserId,
  deleteWish,
  fail,
  getPublicUser,
  giveLink,
  isSurprise,
  membership,
  nameOf,
  notify,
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

/** Relance la recherche d'aperçu si le lien a changé. */
async function schedulePreview(ctx: MutationCtx, wishId: Id<"wishes">, url: string | undefined, previous?: Doc<"wishes">) {
  if (url === previous?.url && (previous?.previewOf === url || !url)) return;
  // Image choisie à la main : on n'y touche pas.
  if (previous?.manualImage) return;
  if (!url) {
    if (previous?.image || previous?.previewOf) await ctx.db.patch("wishes", wishId, { image: undefined, previewOf: undefined });
    return;
  }
  if (previous && previous.previewOf !== url) await ctx.db.patch("wishes", wishId, { image: undefined, previewOf: undefined });
  await ctx.scheduler.runAfter(0, internal.previews.fetchPreview, { wishId, url });
}

/**
 * Une liste telle qu'on l'écrit : la mienne, ou celle d'un enfant dont je
 * m'occupe. Aucune info sur qui offre quoi, ni sur les idées surprises.
 */
export const myList = query({
  args: { eventId: v.id("events"), ownerId: v.optional(v.id("users")) },
  handler: async (ctx, { eventId, ownerId }) => {
    const userId = await currentUserId(ctx);
    if (userId === null || !(await membership(ctx, eventId, userId))) return null;
    const owner = ownerId ?? userId;
    if (!(await canManageList(ctx, userId, owner))) return null;
    if (!(await membership(ctx, eventId, owner))) return null;
    const wishes = await ctx.db
      .query("wishes")
      .withIndex("by_event_owner", (q) => q.eq("eventId", eventId).eq("ownerId", owner))
      .collect();
    return wishes
      .filter((w) => !isSurprise(w) && !w.archived)
      .map((w) => ({
        _id: w._id,
        title: w.title,
        url: w.url,
        price: w.price,
        note: w.note,
        image: w.image,
        manualImage: w.manualImage ?? false,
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
        image: w.image,
        favorite: w.favorite ?? false,
        isSurprise: isSurprise(w),
        addedBy: isSurprise(w) ? await getPublicUser(ctx, w.addedBy) : null,
        canEdit: isSurprise(w) && w.addedBy === userId,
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

/**
 * Ajouter une envie. Sans `ownerId` : dans ma liste. Avec `ownerId` : une
 * idée surprise, sauf si `surprise: false` et que je tiens cette liste (enfant).
 */
/** Vérifie qu'on peut écrire sur cette liste ; renvoie le propriétaire et si c'est une surprise. */
async function writableList(ctx: MutationCtx, eventId: Id<"events">, ownerId: Id<"users"> | undefined, wantSurprise: boolean | undefined) {
  const { userId } = await requireMember(ctx, eventId);
  const owner = ownerId ?? userId;
  if (owner !== userId && !(await membership(ctx, eventId, owner))) {
    fail("Cette personne ne fait pas partie de l'événement.");
  }
  let surprise = owner !== userId;
  if (wantSurprise === false && owner !== userId) {
    if (!(await canManageList(ctx, userId, owner))) fail("Tu ne tiens pas cette liste.");
    surprise = false;
  }
  const count = (
    await ctx.db
      .query("wishes")
      .withIndex("by_event_owner", (q) => q.eq("eventId", eventId).eq("ownerId", owner))
      .collect()
  ).length;
  return { userId, owner, surprise, count };
}

const MAX_WISHES = 100;
const FULL = "100 envies, c'est déjà une belle liste !";

export const add = mutation({
  args: {
    eventId: v.id("events"),
    ownerId: v.optional(v.id("users")),
    surprise: v.optional(v.boolean()),
    autoTitle: v.optional(v.boolean()),
    ...wishFields,
  },
  handler: async (ctx, { eventId, ownerId, surprise: wantSurprise, autoTitle, ...fields }) => {
    const { userId, owner, surprise, count } = await writableList(ctx, eventId, ownerId, wantSurprise);
    if (count >= MAX_WISHES) fail(FULL);
    const clean = cleanWish(fields);
    const wishId = await ctx.db.insert("wishes", {
      eventId,
      ownerId: owner,
      addedBy: userId,
      surprise,
      ...clean,
      autoTitle: (autoTitle && !!clean.url) || undefined,
    });
    await schedulePreview(ctx, wishId, clean.url);
    return wishId;
  },
});

/** Plusieurs envies collées d'un coup (liens en vrac, liste recopiée). */
export const addMany = mutation({
  args: {
    eventId: v.id("events"),
    ownerId: v.optional(v.id("users")),
    surprise: v.optional(v.boolean()),
    items: v.array(v.object({ title: v.string(), url: v.optional(v.string()), autoTitle: v.optional(v.boolean()) })),
  },
  returns: v.number(),
  handler: async (ctx, { eventId, ownerId, surprise: wantSurprise, items }) => {
    if (items.length === 0) fail("Rien à ajouter.");
    if (items.length > 50) fail("50 envies maximum d'un coup.");
    const { userId, owner, surprise, count } = await writableList(ctx, eventId, ownerId, wantSurprise);
    if (count + items.length > MAX_WISHES) fail(count >= MAX_WISHES ? FULL : `Il reste de la place pour ${MAX_WISHES - count} envies.`);
    const clean = items.map((i) => ({ ...cleanWish(i), autoTitle: i.autoTitle }));
    for (const c of clean) {
      const { autoTitle, ...w } = c;
      const wishId = await ctx.db.insert("wishes", {
        eventId,
        ownerId: owner,
        addedBy: userId,
        surprise,
        ...w,
        autoTitle: (autoTitle && !!w.url) || undefined,
      });
      await schedulePreview(ctx, wishId, w.url);
    }
    return clean.length;
  },
});

/** Qui peut modifier une envie : l'auteur d'une surprise, ou celui qui tient la liste. */
async function requireEditable(ctx: MutationCtx, wishId: Id<"wishes">) {
  const userId = await requireUser(ctx);
  const wish = await ctx.db.get("wishes", wishId);
  if (!wish) fail("Cette envie n'existe plus.");
  const ok = isSurprise(wish) ? wish.addedBy === userId : await canManageList(ctx, userId, wish.ownerId);
  if (!ok) fail("Tu ne peux modifier que ce que tu as écrit.");
  return { userId, wish };
}

export const update = mutation({
  args: { wishId: v.id("wishes"), ...wishFields },
  handler: async (ctx, { wishId, ...fields }) => {
    const { wish } = await requireEditable(ctx, wishId);
    const clean = cleanWish(fields);
    // Le nom a été revu à la main : on ne le remplace plus.
    await ctx.db.patch("wishes", wishId, { ...clean, autoTitle: undefined });
    await schedulePreview(ctx, wishId, clean.url, wish);
  },
});

/** Retouche rapide (après un partage) : ne change que ce qui est donné. */
export const quickEdit = mutation({
  args: { wishId: v.id("wishes"), title: v.optional(v.string()), price: v.optional(v.number()) },
  handler: async (ctx, { wishId, title, price }) => {
    await requireEditable(ctx, wishId);
    const patch: { title?: string; autoTitle?: undefined; price?: number } = {};
    if (title !== undefined) {
      const clean = cleanText(title, 120);
      if (!clean) fail("Donne un nom à cette envie.");
      Object.assign(patch, { title: clean, autoTitle: undefined });
    }
    if (price !== undefined) {
      const clean = cleanPrice(price);
      if (!clean) fail("Indique un prix.");
      patch.price = clean;
    }
    await ctx.db.patch("wishes", wishId, patch);
  },
});

export const toggleFavorite = mutation({
  args: { wishId: v.id("wishes") },
  handler: async (ctx, { wishId }) => {
    const { wish } = await requireEditable(ctx, wishId);
    await ctx.db.patch("wishes", wishId, { favorite: !wish.favorite });
  },
});

export const remove = mutation({
  args: { wishId: v.id("wishes") },
  handler: async (ctx, { wishId }) => {
    if (!(await ctx.db.get("wishes", wishId))) return;
    const { userId, wish } = await requireEditable(ctx, wishId);
    const claim = await ctx.db
      .query("claims")
      .withIndex("by_wish", (q) => q.eq("wishId", wishId))
      .first();
    if (claim) {
      const who = await nameOf(ctx, userId);
      const text = isSurprise(wish)
        ? `${who} a retiré l’idée surprise « ${wish.title} » dont tu t’occupais.`
        : `« ${wish.title} » a été retirée de la liste de ${await nameOf(ctx, wish.ownerId)}. Vérifie avant d’acheter.`;
      await notify(ctx, await claimPeople(ctx, claim), {
        actor: userId,
        eventId: wish.eventId,
        kind: "wish_removed",
        text,
        link: giveLink(wish.eventId, wish.ownerId),
      });
      if (!isSurprise(wish)) {
        // Quelqu'un s'en occupe déjà : on garde l'envie pour lui, sans rien dévoiler au propriétaire.
        await ctx.db.patch("wishes", wishId, { archived: true });
        return;
      }
    }
    await deleteWish(ctx, wishId);
  },
});

/** Adresse d'envoi pour la photo d'une envie (prise ou choisie sur le téléphone). */
export const photoUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    await requireUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

async function replaceImage(ctx: MutationCtx, wish: Doc<"wishes">, image: string | undefined, photoId?: Id<"_storage">) {
  if (wish.photoId && wish.photoId !== photoId) await ctx.storage.delete(wish.photoId);
  await ctx.db.patch("wishes", wish._id, { image, photoId, manualImage: image ? true : undefined });
}

export const setPhoto = mutation({
  args: { wishId: v.id("wishes"), storageId: v.id("_storage") },
  handler: async (ctx, { wishId, storageId }) => {
    const { wish } = await requireEditable(ctx, wishId);
    const meta = await ctx.db.system.get(storageId);
    if (!meta || !(meta.contentType ?? "").startsWith("image/") || meta.size > 8_000_000) {
      await ctx.storage.delete(storageId);
      fail("Choisis une image de moins de 8 Mo.");
    }
    const url = await ctx.storage.getUrl(storageId);
    if (!url) fail("La photo n'a pas pu être enregistrée.");
    await replaceImage(ctx, wish, url, storageId);
  },
});

/** Une image trouvée ailleurs (appui long → « Copier l'adresse de l'image »). */
export const setImageUrl = mutation({
  args: { wishId: v.id("wishes"), url: v.string() },
  handler: async (ctx, { wishId, url }) => {
    const { wish } = await requireEditable(ctx, wishId);
    const clean = cleanUrl(url);
    if (!clean || !clean.startsWith("https://")) fail("Colle une adresse d'image qui commence par https://");
    await replaceImage(ctx, wish, clean.slice(0, 2000));
  },
});

/** Revenir à l'image trouvée automatiquement. */
export const resetImage = mutation({
  args: { wishId: v.id("wishes") },
  handler: async (ctx, { wishId }) => {
    const { wish } = await requireEditable(ctx, wishId);
    await replaceImage(ctx, wish, undefined);
    await ctx.db.patch("wishes", wishId, { previewOf: undefined });
    if (wish.url) await ctx.scheduler.runAfter(0, internal.previews.fetchPreview, { wishId, url: wish.url });
  },
});

/**
 * Où ranger une envie partagée depuis un autre site : chaque Noël, avec les
 * listes que je tiens (la mienne et celles de mes enfants qui y participent).
 */
export const destinations = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return null;
    const me = await getPublicUser(ctx, userId);
    const kids = await ctx.db
      .query("users")
      .withIndex("by_manager", (q) => q.eq("managedBy", userId))
      .collect();
    const memberships = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const out = [];
    for (const m of memberships) {
      const event = await ctx.db.get("events", m.eventId);
      if (!event) continue;
      const lists = [{ ...me, isMe: true }];
      for (const k of kids) {
        if (await membership(ctx, event._id, k._id)) lists.push({ _id: k._id, name: k.name ?? "Sans nom", hue: k.hue ?? 12, isMe: false });
      }
      out.push({ _id: event._id, title: event.title, date: event.date, lists });
    }
    return out.sort((a, b) => a.date - b.date);
  },
});
