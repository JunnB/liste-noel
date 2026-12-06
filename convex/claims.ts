import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import {
  cents,
  claimPeople,
  cleanPrice,
  currentUserId,
  deleteClaim,
  deleteWish,
  fail,
  getPublicUser,
  giveLink,
  membership,
  nameOf,
  notify,
  requireMember,
  requireUser,
} from "./lib";

async function loadWishForGiver(ctx: MutationCtx, wishId: Id<"wishes">) {
  const wish = await ctx.db.get("wishes", wishId);
  if (!wish) fail("Cette envie n'existe plus.");
  const { userId } = await requireMember(ctx, wish.eventId);
  if (wish.ownerId === userId) fail("Pas de triche : tu ne peux pas t'offrir tes propres envies !");
  if (wish.archived) fail("Cette envie a été retirée de la liste.");
  const existing = await ctx.db
    .query("claims")
    .withIndex("by_wish", (q) => q.eq("wishId", wishId))
    .first();
  return { wish, userId, existing };
}

function euros(n: number) {
  return `${n.toFixed(2).replace(".", ",").replace(",00", "")} €`;
}

async function sharesOf(ctx: MutationCtx, claimId: Id<"claims">) {
  return await ctx.db
    .query("shares")
    .withIndex("by_claim", (q) => q.eq("claimId", claimId))
    .collect();
}

async function loadClaim(ctx: MutationCtx, claimId: Id<"claims">) {
  const claim = await ctx.db.get("claims", claimId);
  if (!claim) fail("Ce cadeau n'est plus réservé.");
  const { userId } = await requireMember(ctx, claim.eventId);
  return { claim, userId };
}

/** Si l'envie avait été retirée par son propriétaire et que plus personne ne s'en occupe, on la supprime. */
async function cleanupArchived(ctx: MutationCtx, wishId: Id<"wishes">) {
  const wish = await ctx.db.get("wishes", wishId);
  if (wish?.archived) {
    const still = await ctx.db
      .query("claims")
      .withIndex("by_wish", (q) => q.eq("wishId", wishId))
      .first();
    if (!still) await deleteWish(ctx, wishId);
  }
}

/** « Je l'offre » : je m'occupe seul de ce cadeau. */
export const takeSolo = mutation({
  args: { wishId: v.id("wishes"), price: v.optional(v.number()) },
  handler: async (ctx, { wishId, price }) => {
    const { wish, userId, existing } = await loadWishForGiver(ctx, wishId);
    if (existing) fail("Quelqu'un s'en occupe déjà.");
    return await ctx.db.insert("claims", {
      wishId,
      eventId: wish.eventId,
      mode: "solo",
      buyerId: userId,
      price: cleanPrice(price) ?? wish.price,
      purchased: false,
    });
  },
});

/** « On se le partage » : je lance un cadeau commun et je l'achète. */
export const startGroup = mutation({
  args: { wishId: v.id("wishes"), price: v.optional(v.number()), myAmount: v.number() },
  handler: async (ctx, { wishId, price, myAmount }) => {
    const { wish, userId, existing } = await loadWishForGiver(ctx, wishId);
    if (existing) fail("Quelqu'un s'en occupe déjà. Tu peux rejoindre sa cagnotte.");
    // Sans prix : cagnotte libre, chacun met ce qu'il veut.
    const total = price === undefined ? undefined : cleanPrice(price);
    if (total !== undefined && (!total || total <= 0)) fail("Indique un prix, ou laisse vide pour une cagnotte libre.");
    const amount = cleanPrice(myAmount) ?? 0;
    if (amount <= 0) fail("Indique ta part.");
    if (total !== undefined && amount > total) fail("Ta part dépasse le prix du cadeau.");
    const claimId = await ctx.db.insert("claims", {
      wishId,
      eventId: wish.eventId,
      mode: "group",
      buyerId: userId,
      price: total,
      purchased: false,
    });
    await ctx.db.insert("shares", {
      claimId,
      wishId,
      eventId: wish.eventId,
      userId,
      amount,
      settled: true, // on ne se doit rien à soi-même
    });
    // On propose aux autres de participer. Jamais au destinataire.
    if (total === undefined || amount < total) {
      const members = await ctx.db
        .query("members")
        .withIndex("by_event", (q) => q.eq("eventId", wish.eventId))
        .collect();
      await notify(
        ctx,
        members.map((m) => m.userId).filter((id) => id !== wish.ownerId),
        {
          actor: userId, hideFrom: wish?.ownerId,
          eventId: wish.eventId,
          kind: "group_started",
          text:
            total === undefined
              ? `${await nameOf(ctx, userId)} lance une cagnotte pour ${await nameOf(ctx, wish.ownerId)} : « ${wish.title} ». Chacun met ce qu’il veut.`
              : `${await nameOf(ctx, userId)} lance un cadeau commun pour ${await nameOf(ctx, wish.ownerId)} : « ${wish.title} » (${euros(total)}). Il reste ${euros(cents(total - amount))} à réunir.`,
          link: giveLink(wish.eventId, wish.ownerId),
        },
      );
    }
    return claimId;
  },
});

/** Rejoindre (ou modifier sa part dans) un cadeau commun. */
export const setShare = mutation({
  args: { claimId: v.id("claims"), amount: v.number() },
  handler: async (ctx, { claimId, amount }) => {
    const { claim, userId } = await loadClaim(ctx, claimId);
    if (claim.mode !== "group") fail("Ce cadeau est offert par une seule personne.");
    const wish = await ctx.db.get("wishes", claim.wishId);
    if (!wish || wish.ownerId === userId) fail("Pas de triche !");
    const value = cleanPrice(amount) ?? 0;
    if (value <= 0) fail("Indique un montant.");
    const shares = await sharesOf(ctx, claimId);
    const others = cents(shares.filter((s) => s.userId !== userId).reduce((t, s) => t + s.amount, 0));
    const left = cents((claim.price ?? 0) - others);
    if (claim.price !== undefined && value > left + 0.001) {
      fail(left > 0 ? `Il ne reste que ${left.toFixed(2).replace(".", ",")} € à financer.` : "Ce cadeau est déjà entièrement financé.");
    }
    const mine = shares.find((s) => s.userId === userId);
    if (mine) {
      await ctx.db.patch("shares", mine._id, { amount: value });
    } else {
      await ctx.db.insert("shares", {
        claimId,
        wishId: claim.wishId,
        eventId: claim.eventId,
        userId,
        amount: value,
        settled: userId === claim.buyerId,
      });
      await notify(ctx, [claim.buyerId], {
        actor: userId, hideFrom: wish?.ownerId,
        eventId: claim.eventId,
        kind: "share_joined",
        text: `${await nameOf(ctx, userId)} participe à « ${wish.title} » pour ${euros(value)}.`,
        link: giveLink(claim.eventId, wish.ownerId),
      });
    }
    const wasFunded = cents(others + (mine?.amount ?? 0)) >= (claim.price ?? 0);
    if (claim.price !== undefined && !wasFunded && cents(others + value) >= claim.price) {
      await notify(ctx, [...(await claimPeople(ctx, claim))], {
        actor: userId, hideFrom: wish?.ownerId,
        eventId: claim.eventId,
        kind: "group_funded",
        text: `« ${wish.title} » est entièrement financé. ${await nameOf(ctx, claim.buyerId)} peut l’acheter.`,
        link: giveLink(claim.eventId, wish.ownerId),
      });
    }
  },
});

/** Me retirer d'un cadeau (seul ou commun). */
export const leave = mutation({
  args: { claimId: v.id("claims") },
  handler: async (ctx, { claimId }) => {
    const { claim, userId } = await loadClaim(ctx, claimId);
    const shares = await sharesOf(ctx, claimId);
    const others = shares
      .filter((s) => s.userId !== userId)
      .sort((a, b) => a._creationTime - b._creationTime);
    if (claim.buyerId === userId) {
      if (claim.mode === "solo" || others.length === 0) {
        await deleteClaim(ctx, claimId);
        await cleanupArchived(ctx, claim.wishId);
        return;
      }
      if (claim.purchased) fail("Tu as déjà acheté ce cadeau : tu ne peux plus te retirer.");
      // Le relais passe au premier participant.
      const next = others[0];
      await ctx.db.patch("claims", claimId, { buyerId: next.userId });
      for (const s of others) await ctx.db.patch("shares", s._id, { settled: s._id === next._id });
      const wish = await ctx.db.get("wishes", claim.wishId);
      if (wish) {
        const who = await nameOf(ctx, userId);
        const link = giveLink(claim.eventId, wish.ownerId);
        await notify(ctx, [next.userId], {
          actor: userId, hideFrom: wish?.ownerId,
          eventId: claim.eventId,
          kind: "buyer_changed",
          text: `${who} s’est retiré de « ${wish.title} » : c’est toi qui l’achètes maintenant. Les autres te rembourseront leur part.`,
          link,
        });
        await notify(
          ctx,
          others.slice(1).map((s) => s.userId),
          {
            actor: userId, hideFrom: wish?.ownerId,
            eventId: claim.eventId,
            kind: "buyer_changed",
            text: `${who} s’est retiré de « ${wish.title} ». ${await nameOf(ctx, next.userId)} l’achète désormais : c’est à lui ou elle que tu rembourseras ta part.`,
            link,
          },
        );
      }
    }
    const mine = shares.find((s) => s.userId === userId);
    if (mine) {
      if (mine.settled && claim.buyerId !== userId) {
        fail("Ta part a déjà été remboursée : vois avec l'acheteur avant de te retirer.");
      }
      await ctx.db.delete("shares", mine._id);
      if (claim.buyerId !== userId) {
        const wish = await ctx.db.get("wishes", claim.wishId);
        if (wish) {
          await notify(ctx, [claim.buyerId], {
            actor: userId, hideFrom: wish?.ownerId,
            eventId: claim.eventId,
            kind: "share_left",
            text: `${await nameOf(ctx, userId)} ne participe plus à « ${wish.title} ». Il manque ${euros(mine.amount)}.`,
            link: giveLink(claim.eventId, wish.ownerId),
          });
        }
      }
    }
  },
});

/** « C'est moi qui l'achète » : un participant reprend l'achat d'un cadeau commun. */
/**
 * Changer qui achète un cadeau commun : soi-même (« C'est moi qui l'achète »),
 * ou quelqu'un d'autre du Noël (celui qui a vraiment acheté, ou qui collecte
 * la cagnotte). C'est à lui que les autres remboursent leur part.
 */
export const becomeBuyer = mutation({
  args: { claimId: v.id("claims"), buyerId: v.optional(v.id("users")) },
  handler: async (ctx, { claimId, buyerId }) => {
    const { claim, userId } = await loadClaim(ctx, claimId);
    const target = buyerId ?? userId;
    if (claim.buyerId === target) return;
    const wish = await ctx.db.get("wishes", claim.wishId);
    // Le destinataire peut être l'acheteur : il a acheté lui-même ce qu'il voulait.
    if (!wish || wish.ownerId === userId) fail("Pas de triche !");
    if (!(await membership(ctx, claim.eventId, target))) fail("Cette personne ne fait pas partie de ce Noël.");
    if (claim.mode === "solo") {
      // Je paie tout, mais quelqu'un d'autre l'achète : je lui devrai le prix.
      if (claim.buyerId !== userId) fail("C'est à celui qui offre de choisir qui l'achète.");
      const price = claim.price ?? wish.price;
      if (!price || price <= 0) fail("Indique d'abord le prix : c'est ce que tu lui devras.");
      await ctx.db.patch("claims", claimId, { mode: "group", buyerId: target, price });
      await ctx.db.insert("shares", { claimId, wishId: wish._id, eventId: claim.eventId, userId, amount: price, settled: false });
      await notify(ctx, [target], {
        actor: userId, hideFrom: wish?.ownerId, eventId: claim.eventId, kind: "buyer_changed",
        text: `${await nameOf(ctx, userId)} t’a désigné·e pour acheter « ${wish.title} ». ${await nameOf(ctx, userId)} paie tout et te remboursera ${euros(price)}.`,
        link: giveLink(claim.eventId, wish.ownerId),
      });
      return;
    }
    const shares = await sharesOf(ctx, claimId);
    // Désigner quelqu'un d'autre : réservé à ceux qui sont dans le cadeau.
    if (target !== userId && claim.buyerId !== userId && !shares.some((s) => s.userId === userId)) {
      fail("Seuls ceux qui participent peuvent changer l'acheteur.");
    }
    // Déjà coché « acheté » : seul l'acheteur actuel peut corriger.
    if (claim.purchased && claim.buyerId !== userId) fail("Le cadeau est déjà acheté : vois avec l'acheteur.");
    if (shares.some((s) => s.userId !== claim.buyerId && s.userId !== target && s.settled)) {
      fail("Quelqu'un a déjà remboursé l'acheteur : vois avec lui avant de changer.");
    }
    const previous = claim.buyerId;
    await ctx.db.patch("claims", claimId, { buyerId: target });
    for (const s of shares) await ctx.db.patch("shares", s._id, { settled: s.userId === target });
    const who = await nameOf(ctx, target);
    const by = target === userId ? "" : ` (changé par ${await nameOf(ctx, userId)})`;
    await notify(
      ctx,
      [...new Set([previous, target, ...shares.map((s) => s.userId)])].filter((id) => id !== userId),
      {
        actor: userId, hideFrom: wish?.ownerId,
        eventId: claim.eventId,
        kind: "buyer_changed",
        text: `${who} achète « ${wish.title} » à la place de ${await nameOf(ctx, previous)}${by} : c’est à ${who} que tu rembourseras ta part.`,
        link: giveLink(claim.eventId, wish.ownerId),
      },
    );
  },
});

export const setPurchased = mutation({
  args: { claimId: v.id("claims"), purchased: v.boolean() },
  handler: async (ctx, { claimId, purchased }) => {
    const { claim, userId } = await loadClaim(ctx, claimId);
    if (claim.buyerId !== userId) fail("C'est à l'acheteur de cocher cette case.");
    await ctx.db.patch("claims", claimId, { purchased });
  },
});

export const setPrice = mutation({
  args: { claimId: v.id("claims"), price: v.number() },
  handler: async (ctx, { claimId, price }) => {
    const { claim, userId } = await loadClaim(ctx, claimId);
    if (claim.buyerId !== userId) fail("Seul l'acheteur peut changer le prix.");
    const total = cleanPrice(price);
    if (!total || total <= 0) fail("Indique un prix.");
    if (claim.mode === "group") {
      const collected = cents((await sharesOf(ctx, claimId)).reduce((t, s) => t + s.amount, 0));
      if (total < collected) fail(`Les parts promises font déjà ${collected.toFixed(2).replace(".", ",")} €.`);
    }
    await ctx.db.patch("claims", claimId, { price: total });
  },
});

/** Marquer une part comme remboursée (par l'acheteur ou par celui qui doit). */
export const setSettled = mutation({
  args: { shareId: v.id("shares"), settled: v.boolean() },
  handler: async (ctx, { shareId, settled }) => {
    const userId = await requireUser(ctx);
    const share = await ctx.db.get("shares", shareId);
    if (!share) fail("Cette part n'existe plus.");
    const claim = await ctx.db.get("claims", share.claimId);
    if (!claim) fail("Ce cadeau n'existe plus.");
    if (share.userId === claim.buyerId) return;
    if (userId !== claim.buyerId && userId !== share.userId) fail("Ce remboursement ne te concerne pas.");
    if (share.settled === settled) return;
    await ctx.db.patch("shares", shareId, { settled });
    if (!settled) return;
    const wish = await ctx.db.get("wishes", claim.wishId);
    const title = wish?.title ?? "un cadeau commun";
    const who = await nameOf(ctx, userId);
    if (userId === claim.buyerId) {
      await notify(ctx, [share.userId], {
        actor: userId, hideFrom: wish?.ownerId,
        eventId: claim.eventId,
        kind: "share_settled",
        text: `${who} a bien reçu tes ${euros(share.amount)} pour « ${title} ». Vous êtes quittes.`,
        link: "/hotte",
      });
    } else {
      await notify(ctx, [claim.buyerId], {
        actor: userId, hideFrom: wish?.ownerId,
        eventId: claim.eventId,
        kind: "share_settled",
        text: `${who} indique t’avoir remboursé ${euros(share.amount)} pour « ${title} ».`,
        link: "/hotte",
      });
    }
  },
});

type Row = {
  claimId: Id<"claims">;
  wishId: Id<"wishes">;
  wishTitle: string;
  wishUrl?: string;
  wishImage?: string;
  archived: boolean;
  event: { _id: Id<"events">; title: string; date: number };
  recipient: { _id: Id<"users">; name: string; hue: number };
  mode: "solo" | "group";
  isBuyer: boolean;
  buyer: { _id: Id<"users">; name: string; hue: number };
  price?: number;
  myAmount: number;
  collected: number;
  remaining: number;
  participants: number;
  purchased: boolean;
};

/** Ma « hotte » : tout ce que j'offre, et les comptes entre proches. */
export const myBasket = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return null;
    const asBuyer = await ctx.db
      .query("claims")
      .withIndex("by_buyer", (q) => q.eq("buyerId", userId))
      .collect();
    const myShares = await ctx.db
      .query("shares")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const claimIds = new Set<Id<"claims">>([...asBuyer.map((c) => c._id), ...myShares.map((s) => s.claimId)]);

    const rows: Row[] = [];
    // Dettes : ce que je dois (je ne suis pas l'acheteur) et ce qu'on me doit.
    // forRecipient : je dois ma part au destinataire lui-même (il a acheté son
    // cadeau ou reçoit la cagnotte). Lui ne voit pas cette dette : on ne la
    // compense donc pas avec ce qu'il me doit par ailleurs.
    const iOwe: { shareId: Id<"shares">; to: Row["buyer"]; amount: number; wishTitle: string; settled: boolean; eventId: Id<"events">; eventTitle: string; forRecipient: boolean }[] = [];
    const owedToMe: { shareId: Id<"shares">; from: Row["buyer"]; amount: number; wishTitle: string; settled: boolean; eventId: Id<"events">; eventTitle: string }[] = [];

    for (const claimId of claimIds) {
      const claim = await ctx.db.get("claims", claimId);
      if (!claim) continue;
      const wish = await ctx.db.get("wishes", claim.wishId);
      const event = await ctx.db.get("events", claim.eventId);
      if (!wish || !event) continue;
      // Mon propre cadeau (je l'ai acheté moi-même, ou je reçois la cagnotte) :
      // je ne dois voir ni qui participe, ni combien. Rien dans ma hotte.
      if (wish.ownerId === userId) continue;
      const shares = await ctx.db
        .query("shares")
        .withIndex("by_claim", (q) => q.eq("claimId", claimId))
        .collect();
      const collected = cents(shares.reduce((t, s) => t + s.amount, 0));
      const buyer = await getPublicUser(ctx, claim.buyerId);
      const isBuyer = claim.buyerId === userId;
      const mine = shares.find((s) => s.userId === userId);
      rows.push({
        claimId,
        wishId: wish._id,
        wishTitle: wish.title,
        wishUrl: wish.url,
        wishImage: wish.image,
        archived: wish.archived ?? false,
        event: { _id: event._id, title: event.title, date: event.date },
        recipient: await getPublicUser(ctx, wish.ownerId),
        mode: claim.mode,
        isBuyer,
        buyer,
        price: claim.price,
        myAmount: claim.mode === "solo" ? (claim.price ?? 0) : (mine?.amount ?? 0),
        collected,
        remaining: claim.mode === "group" && claim.price !== undefined ? Math.max(0, cents(claim.price - collected)) : 0,
        participants: claim.mode === "solo" ? 1 : shares.length,
        purchased: claim.purchased,
      });
      if (claim.mode === "group") {
        for (const s of shares) {
          if (s.userId === claim.buyerId) continue;
          if (isBuyer) {
            owedToMe.push({
              shareId: s._id,
              from: await getPublicUser(ctx, s.userId),
              amount: s.amount,
              wishTitle: wish.title,
              settled: s.settled,
              eventId: event._id,
              eventTitle: event.title,
            });
          } else if (s.userId === userId) {
            iOwe.push({ shareId: s._id, to: buyer, amount: s.amount, wishTitle: wish.title, settled: s.settled, eventId: event._id, eventTitle: event.title, forRecipient: claim.buyerId === wish.ownerId });
          }
        }
      }
    }
    rows.sort((a, b) => a.event.date - b.event.date || Number(a.purchased) - Number(b.purchased) || a.recipient.name.localeCompare(b.recipient.name));
    // Solde net par Noël et par personne : 50 € dans un sens et 50 € dans
    // l'autre s'annulent, on ne se fait pas de virements pour rien.
    const nets = new Map<string, number>();
    for (const d of owedToMe) if (!d.settled) nets.set(`${d.eventId}:${d.from._id}`, (nets.get(`${d.eventId}:${d.from._id}`) ?? 0) + d.amount);
    for (const d of iOwe) {
      const key = `${d.eventId}:${d.to._id}${d.forRecipient ? ":cadeau" : ""}`;
      if (!d.settled) nets.set(key, (nets.get(key) ?? 0) - d.amount);
    }
    const net = [...nets.values()].map(cents);
    return {
      rows,
      iOwe,
      owedToMe,
      totals: {
        budget: cents(rows.reduce((t, r) => t + r.myAmount, 0)),
        toBuy: rows.filter((r) => r.isBuyer && !r.purchased).length,
        iOwe: cents(net.filter((n) => n < 0).reduce((t, n) => t - n, 0)),
        owedToMe: cents(net.filter((n) => n > 0).reduce((t, n) => t + n, 0)),
      },
    };
  },
});
