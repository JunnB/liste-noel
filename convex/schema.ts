import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    // Teinte (0-360) de la pastille d'avatar, tirée à la création.
    hue: v.optional(v.number()),
    // Profil enfant : pas de compte, sa liste est tenue par un parent.
    managedBy: v.optional(v.id("users")),
    // Identifiant dans l'ancienne base (Supabase), pour un import rejouable.
    legacyId: v.optional(v.string()),
  })
    .index("by_manager", ["managedBy"])
    .index("by_legacy", ["legacyId"]),

  // Un événement = un Noël partagé (famille, amis…).
  events: defineTable({
    title: v.string(),
    note: v.optional(v.string()),
    ownerId: v.id("users"),
    code: v.string(), // code d'invitation court, ex. "SAPIN-4K7Q"
    date: v.number(), // jour J (timestamp ms)
    legacyId: v.optional(v.string()),
  })
    .index("by_code", ["code"])
    .index("by_legacy", ["legacyId"])
    .index("by_owner", ["ownerId"]),

  members: defineTable({
    eventId: v.id("events"),
    userId: v.id("users"),
  })
    .index("by_event", ["eventId"])
    .index("by_user", ["userId"])
    .index("by_event_user", ["eventId", "userId"]),

  // Une envie dans la liste de `ownerId`. `surprise` = idée glissée par un
  // proche : le propriétaire (ou le parent qui tient sa liste) ne la voit jamais.
  wishes: defineTable({
    eventId: v.id("events"),
    ownerId: v.id("users"),
    addedBy: v.id("users"),
    title: v.string(),
    url: v.optional(v.string()),
    price: v.optional(v.number()), // prix indicatif
    note: v.optional(v.string()),
    favorite: v.optional(v.boolean()),
    // Retirée par le propriétaire alors que quelqu'un s'en occupait déjà :
    // on la garde pour prévenir les acheteurs, le propriétaire ne la voit plus.
    archived: v.optional(v.boolean()),
    surprise: v.optional(v.boolean()),
    // Aperçu du lien (image Open Graph), récupéré en tâche de fond.
    image: v.optional(v.string()),
    previewOf: v.optional(v.string()), // l'URL pour laquelle l'aperçu a été cherché
    previewVersion: v.optional(v.number()), // version de la recherche d'aperçu
    aiPriceTried: v.optional(v.boolean()), // prix déjà cherché par Claude sur le web
    // Nom deviné depuis le lien (partage rapide, collage) : remplacé par le
    // vrai nom de la page si on arrive à la lire.
    autoTitle: v.optional(v.boolean()),
    // Photo choisie à la main (envoyée depuis le téléphone, ou adresse
    // d'image collée) : prioritaire, jamais remplacée par l'aperçu.
    photoId: v.optional(v.id("_storage")),
    manualImage: v.optional(v.boolean()),
  })
    .index("by_event", ["eventId"])
    .index("by_event_owner", ["eventId", "ownerId"]),

  // Qui s'occupe d'une envie. Au plus un par envie. Invisible pour le
  // propriétaire de la liste.
  claims: defineTable({
    wishId: v.id("wishes"),
    eventId: v.id("events"),
    mode: v.union(v.literal("solo"), v.literal("group")),
    buyerId: v.id("users"), // la personne qui achète (et avance l'argent)
    price: v.optional(v.number()), // prix réel ; absent en groupe = cagnotte libre
    purchased: v.boolean(),
  })
    .index("by_wish", ["wishId"])
    .index("by_event", ["eventId"])
    .index("by_buyer", ["buyerId"]),

  // Les parts d'un cadeau commun (mode "group"). La part de l'acheteur
  // en fait partie. `settled` = remboursé à l'acheteur.
  shares: defineTable({
    claimId: v.id("claims"),
    wishId: v.id("wishes"),
    eventId: v.id("events"),
    userId: v.id("users"),
    amount: v.number(),
    settled: v.boolean(),
  })
    .index("by_claim", ["claimId"])
    .index("by_user", ["userId"])
    .index("by_event", ["eventId"])
    .index("by_claim_user", ["claimId", "userId"]),

  // Anciens mots de passe bcrypt (première version de l'app), que le composant
  // mot de passe ne sait pas vérifier : convertis à la première connexion.
  legacyPasswords: defineTable({
    userId: v.id("users"),
    username: v.string(),
    hash: v.string(),
    failures: v.number(),
  }).index("by_username", ["username"]),

  // Les nouvelles qui s'affichent sous la cloche. Jamais rien qui dévoile
  // à quelqu'un ce qu'on lui offre.
  notifications: defineTable({
    userId: v.id("users"),
    eventId: v.optional(v.id("events")),
    kind: v.string(),
    text: v.string(),
    link: v.optional(v.string()),
    read: v.boolean(),
  })
    .index("by_user", ["userId"])
    .index("by_user_read", ["userId", "read"]),
});
