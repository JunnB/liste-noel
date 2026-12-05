import { v } from "convex/values";
import { encodePHC } from "password-hash-wasm/scrypt-encode";
import { components } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import bcrypt from "bcryptjs";
import { nextChristmasEve, uniqueCode } from "./events";
import { cents, cleanText, cleanUrl } from "./lib";

// Import de l'ancienne base (Prisma / better-auth sur Supabase).
// Lancé une fois par scripts/legacy-import.mjs avec une clé de déploiement.
// Rejouable : un Noël déjà importé (legacyId) est sauté, un compte qui existe
// déjà (même e-mail) est réutilisé tel quel.

// `hash` : hash better-auth `<sel hex>:<clé hex>` (scrypt N=2^14, r=16, p=1),
// le même que lucia Scrypt, que le composant mot de passe sait vérifier.
const user = v.object({ id: v.string(), email: v.string(), name: v.string(), hash: v.optional(v.string()) });

async function toPHC(hash: string) {
  const [salt, key] = hash.split(":");
  if (!salt || !key || !/^[0-9a-f]+$/i.test(key)) return null;
  const bytes = new Uint8Array(key.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(key.slice(i * 2, i * 2 + 2), 16);
  return await encodePHC({ ln: 14, r: 16, p: 1, salt: new TextEncoder().encode(salt), hash: bytes });
}
const event = v.object({
  id: v.string(),
  title: v.string(),
  description: v.optional(v.string()),
  creatorId: v.string(),
  participants: v.array(v.string()),
  // Jour J d'origine (timestamp ms) : la veille de Noël de l'année du Noël.
  date: v.optional(v.number()),
});
const item = v.object({
  id: v.string(),
  eventId: v.string(),
  ownerId: v.string(),
  title: v.string(),
  description: v.optional(v.string()),
  url: v.optional(v.string()),
  isBonus: v.boolean(),
  addedBy: v.optional(v.string()),
});
const contribution = v.object({
  itemId: v.string(),
  userId: v.string(),
  amount: v.number(),
  totalPrice: v.optional(v.number()),
  type: v.string(),
  hasAdvanced: v.boolean(),
});
const debt = v.object({ itemId: v.string(), fromUserId: v.string(), toUserId: v.string(), isSettled: v.boolean() });

export const importAll = internalMutation({
  args: {
    users: v.array(user),
    events: v.array(event),
    items: v.array(item),
    contributions: v.array(contribution),
    debts: v.array(debt),
  },
  returns: v.object({
    // Comptes créés ici : leur mot de passe est à importer dans le composant.
    // Lignes pour la table `passwords` du composant authPassword (import CLI).
    passwords: v.array(v.object({ userId: v.string(), passwordHashPHC: v.string() })),
    stats: v.any(),
  }),
  handler: async (ctx, args) => {
    const userIds = new Map<string, Id<"users">>();
    const passwords: { userId: string; passwordHashPHC: string }[] = [];
    let newUsers = 0;
    let noPassword = 0;
    let bcryptUsers = 0;
    let reusedUsers = 0;

    for (const u of args.users) {
      const username = u.email.trim().toLowerCase();
      const already = await ctx.db
        .query("users")
        .withIndex("by_legacy", (q) => q.eq("legacyId", u.id))
        .first();
      if (already) {
        userIds.set(u.id, already._id);
        continue;
      }
      const existing = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, { username });
      if (existing) {
        // Déjà inscrit sur la nouvelle app : on garde ce compte et son mot de passe.
        const id = existing as Id<"users">;
        const doc = await ctx.db.get("users", id);
        await ctx.db.patch("users", id, { legacyId: u.id, ...(doc?.name ? {} : { name: cleanText(u.name, 40) }) });
        userIds.set(u.id, id);
        reusedUsers++;
        continue;
      }
      const id = await ctx.db.insert("users", {
        name: cleanText(u.name, 40),
        hue: Math.floor(Math.random() * 360),
        legacyId: u.id,
      });
      const res = await ctx.runMutation(components.authUsername.public.setUsername, { userId: id, username });
      if (!res.success) throw new Error(`Identifiant refusé pour ${u.id} : ${JSON.stringify(res.userError)}`);
      userIds.set(u.id, id);
      newUsers++;
      const phc = u.hash ? await toPHC(u.hash) : null;
      if (phc) passwords.push({ userId: id, passwordHashPHC: phc });
      else if (u.hash && /^\$2[aby]\$/.test(u.hash)) {
        await ctx.db.insert("legacyPasswords", { userId: id, username, hash: u.hash, failures: 0 });
        bcryptUsers++;
      } else noPassword++;
    }

    const eventIds = new Map<string, Id<"events">>();
    let skippedEvents = 0;
    for (const e of args.events) {
      const ownerId = userIds.get(e.creatorId);
      if (!ownerId) continue;
      const already = await ctx.db
        .query("events")
        .withIndex("by_legacy", (q) => q.eq("legacyId", e.id))
        .first();
      if (already) {
        skippedEvents++;
        continue;
      }
      const eventId = await ctx.db.insert("events", {
        title: cleanText(e.title, 60) ?? "Noël",
        note: cleanText(e.description, 280),
        ownerId,
        code: await uniqueCode(ctx),
        date: e.date ?? nextChristmasEve(Date.now()),
        legacyId: e.id,
      });
      eventIds.set(e.id, eventId);
      const memberIds = new Set([ownerId, ...e.participants.map((p) => userIds.get(p)).filter((x) => x !== undefined)]);
      for (const userId of memberIds) await ctx.db.insert("members", { eventId, userId });
    }

    const wishIds = new Map<string, { wishId: Id<"wishes">; eventId: Id<"events">; ownerId: Id<"users"> }>();
    for (const it of args.items) {
      const eventId = eventIds.get(it.eventId);
      const ownerId = userIds.get(it.ownerId);
      if (!eventId || !ownerId) continue;
      const adder = (it.addedBy && userIds.get(it.addedBy)) || ownerId;
      const surprise = it.isBonus && adder !== ownerId;
      const wishId = await ctx.db.insert("wishes", {
        eventId,
        ownerId,
        addedBy: adder,
        title: cleanText(it.title, 120) ?? "Une envie",
        url: cleanUrl(it.url),
        note: cleanText(it.description, 400),
        surprise,
      });
      wishIds.set(it.id, { wishId, eventId, ownerId });
    }

    // Réservations : une seule personne → cadeau solo ; plusieurs (ou une part
    // partielle) → cadeau commun, acheté par celui qui a avancé l'argent.
    const byItem = new Map<string, typeof args.contributions>();
    for (const c of args.contributions) byItem.set(c.itemId, [...(byItem.get(c.itemId) ?? []), c]);
    let solo = 0;
    let group = 0;
    for (const [itemId, all] of byItem) {
      const wish = wishIds.get(itemId);
      if (!wish) continue;
      const contribs = all
        .map((c) => ({ ...c, uid: userIds.get(c.userId) }))
        .filter((c): c is typeof c & { uid: Id<"users"> } => c.uid !== undefined && c.uid !== wish.ownerId);
      if (contribs.length === 0) continue;
      const totals = contribs.map((c) => c.totalPrice).filter((p): p is number => typeof p === "number" && p > 0);
      const total = totals.length ? Math.max(...totals) : undefined;
      const first = contribs[0];
      const isSolo =
        contribs.length === 1 &&
        (first.type === "FULL" || total === undefined || first.amount <= 0 || first.amount >= total);
      if (isSolo) {
        await ctx.db.insert("claims", {
          wishId: wish.wishId,
          eventId: wish.eventId,
          mode: "solo",
          buyerId: first.uid,
          price: total ?? (first.amount > 0 ? cents(first.amount) : undefined),
          purchased: first.hasAdvanced,
        });
        solo++;
        continue;
      }
      const debts = args.debts.filter((d) => d.itemId === itemId);
      const advancer = contribs.find((c) => c.hasAdvanced);
      const buyerId =
        advancer?.uid ?? (debts[0] && userIds.get(debts[0].toUserId)) ?? first.uid;
      const sum = contribs.reduce((t, c) => t + c.amount, 0);
      const claimId = await ctx.db.insert("claims", {
        wishId: wish.wishId,
        eventId: wish.eventId,
        mode: "group",
        buyerId,
        price: cents(Math.max(total ?? 0, sum)),
        purchased: !!advancer,
      });
      for (const c of contribs) {
        const d = debts.find((x) => userIds.get(x.fromUserId) === c.uid);
        await ctx.db.insert("shares", {
          claimId,
          wishId: wish.wishId,
          eventId: wish.eventId,
          userId: c.uid,
          amount: cents(c.amount),
          settled: c.uid === buyerId ? true : (d?.isSettled ?? false),
        });
      }
      group++;
    }

    return {
      passwords,
      stats: {
        users: args.users.length,
        newUsers,
        noPassword,
        bcryptUsers,
        reusedUsers,
        events: eventIds.size,
        skippedEvents,
        wishes: wishIds.size,
        solo,
        group,
      },
    };
  },
});

// Connexion avec un ancien mot de passe bcrypt : si l'identifiant n'a qu'un
// hash bcrypt importé et que le mot de passe correspond, on le convertit en
// mot de passe normal. Le client relance ensuite la connexion classique.
const MAX_FAILURES = 10;

/**
 * Remet à leur vraie année les Noëls importés : le premier import leur a
 * donné à tous le Noël à venir. Ne touche qu'aux Noëls dont la date est
 * encore celle posée par l'import (jamais modifiée à la main). Rejouable.
 */
export const fixEventDates = internalMutation({
  args: { events: v.array(v.object({ id: v.string(), date: v.number() })) },
  returns: v.number(),
  handler: async (ctx, args) => {
    let fixed = 0;
    for (const e of args.events) {
      const event = await ctx.db
        .query("events")
        .withIndex("by_legacy", (q) => q.eq("legacyId", e.id))
        .first();
      if (!event || event.date === e.date) continue;
      if (event.date !== nextChristmasEve(event._creationTime)) continue;
      await ctx.db.patch("events", event._id, { date: e.date });
      fixed++;
    }
    return fixed;
  },
});

export const legacyRow = internalQuery({
  args: { username: v.string() },
  handler: async (ctx, { username }) =>
    await ctx.db
      .query("legacyPasswords")
      .withIndex("by_username", (q) => q.eq("username", username))
      .first(),
});

export const settleLegacy = internalMutation({
  args: { id: v.id("legacyPasswords"), password: v.optional(v.string()) },
  handler: async (ctx, { id, password }) => {
    const row = await ctx.db.get("legacyPasswords", id);
    if (!row) return false;
    if (password === undefined) {
      await ctx.db.patch("legacyPasswords", id, { failures: row.failures + 1 });
      return false;
    }
    const res = await ctx.runMutation(components.authPassword.public._internal_dangerous_setPassword, {
      userId: row.userId,
      password,
      minimumLength: 8,
    });
    if (!res.success) return false;
    await ctx.db.delete("legacyPasswords", id);
    return true;
  },
});

export const claimLegacyPassword = action({
  args: { username: v.string(), password: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { username, password }): Promise<boolean> => {
    const row = await ctx.runQuery(internal.legacy.legacyRow, { username: username.trim().toLowerCase() });
    if (!row || row.failures >= MAX_FAILURES || password.length > 200) return false;
    const ok = await bcrypt.compare(password, row.hash);
    return await ctx.runMutation(internal.legacy.settleLegacy, { id: row._id, password: ok ? password : undefined });
  },
});
