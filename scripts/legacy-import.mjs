// Importe l'ancienne base (Prisma + better-auth, Postgres) dans Convex.
//
//   LEGACY_DATABASE_URL=postgres://… CONVEX_DEPLOY_KEY=… node scripts/legacy-import.mjs [--dry-run]
//
// Sur Vercel, le build le lance avec LEGACY_IMPORT=1 et lit l'URL du store
// Supabase connecté (POSTGRES_URL_NON_POOLING).
// Sans CONVEX_DEPLOY_KEY, vise le déploiement de dev (npx convex dev).
// 1. lit les tables de l'ancienne base ;
// 2. appelle legacy:importAll (comptes, Noëls, membres, envies, réservations) ;
// 3. importe les mots de passe (hash scrypt d'origine) dans le composant authPassword.
// Rejouable : les Noëls déjà importés sont sautés.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";

const dryRun = process.argv.includes("--dry-run") || process.env.LEGACY_IMPORT === "dry";
const raw = process.env.LEGACY_DATABASE_URL ?? process.env.POSTGRES_URL_NON_POOLING;
if (!raw) throw new Error("LEGACY_DATABASE_URL (ou POSTGRES_URL_NON_POOLING) manquant");
// sslmode=require ferait vérifier la chaîne de certificats Supabase par pg :
// on garde le chiffrement, sans cette vérification.
const url = new URL(raw);
url.searchParams.delete("sslmode");
const local = ["localhost", "127.0.0.1"].includes(url.hostname);

const db = new pg.Client({ connectionString: url.toString(), ssl: local ? false : { rejectUnauthorized: false } });
await db.connect();
const q = async (sql) => (await db.query(sql)).rows;

// La base a pu être migrée par Prisma (NextAuth : User.password) ou poussée
// avec le schéma better-auth (Account.password, providerId = credential).
const cols = new Set(
  (await q(`select table_name || '.' || column_name as c from information_schema.columns where table_schema = 'public'`)).map((r) => r.c),
);
const passwordFrom = cols.has("Account.password") && cols.has("Account.providerId")
  ? `(select a.password from "Account" a where a."userId" = u.id and a."providerId" = 'credential' and a.password is not null limit 1)`
  : cols.has("User.password")
    ? `u.password`
    : `null`;
const users = await q(`select u.id, u.email, u.name, ${passwordFrom} as hash from "User" u order by u."createdAt"`);
const kind = (h) => (!h ? "aucun" : /^\$2[aby]\$/.test(h) ? "bcrypt" : /^[0-9a-f]+:[0-9a-f]+$/i.test(h) ? "scrypt" : "inconnu");
const kinds = users.reduce((m, u) => ((m[kind(u.hash)] = (m[kind(u.hash)] ?? 0) + 1), m), {});
const events = await q(`
  select e.id, e.title, e.description, e."creatorId", e."createdAt",
    coalesce(array_agg(p."userId") filter (where p."userId" is not null), '{}') as participants
  from "Event" e left join "EventParticipant" p on p."eventId" = e.id
  group by e.id order by e."createdAt"`);
const items = await q(`
  select i.id, l."eventId", l."userId" as "ownerId", i.title, i.description, i."amazonUrl" as url,
    i."isBonus", i."addedByUserId" as "addedBy"
  from "Item" i join "List" l on l.id = i."listId" order by i."createdAt"`);
const contributions = await q(`
  select "itemId", "userId", amount, "totalPrice", "contributionType" as type, "hasAdvanced"
  from "Contribution" order by "createdAt"`);
const debts = await q(`select "itemId", "fromUserId", "toUserId", "isSettled" from "Debt"`);
await db.end();

// Un Noël de l'ancienne base n'a pas de date : on prend la veille de Noël
// de l'année où il a été créé (le suivant s'il a été créé après le 25).
const christmasEveOf = (d) => {
  const t = new Date(d).getTime();
  let year = new Date(t).getUTCFullYear();
  if (t > Date.UTC(year, 11, 25, 23)) year += 1;
  return Date.UTC(year, 11, 24, 12);
};
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
const payload = {
  users: users.map((u) => clean(u)),
  events: events.map(({ createdAt, ...e }) => clean({ ...e, date: christmasEveOf(createdAt) })),
  items: items.map((i) => clean(i)),
  contributions: contributions.map((c) => clean({ ...c, amount: Number(c.amount), totalPrice: c.totalPrice === null ? null : Number(c.totalPrice) })),
  debts,
};
console.log(
  `Ancienne base : ${users.length} comptes (mots de passe : ${JSON.stringify(kinds)}), ` +
    `${events.length} Noëls, ${items.length} envies, ${contributions.length} participations, ${debts.length} dettes.`,
);
if (dryRun) process.exit(0);

const dir = mkdtempSync(join(tmpdir(), "legacy-"));
// Avec une clé de preview, `convex run` / `import` doivent viser la preview de
// la branche (celle que `convex deploy` vient de pousser).
const target =
  process.env.CONVEX_DEPLOY_KEY?.startsWith("preview:") && process.env.VERCEL_GIT_COMMIT_REF
    ? ["--preview-name", process.env.VERCEL_GIT_COMMIT_REF]
    : [];
const convex = ([cmd, ...rest]) => {
  try {
    return execFileSync("npx", ["convex", cmd, ...target, ...rest], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  } catch (e) {
    // Sans la ligne de commande : elle contient les données (et les hash).
    throw new Error(`convex ${cmd} a échoué (code ${e.status})`);
  }
};

// `convex run` prend les arguments en JSON sur la ligne de commande.
const out = convex(["run", "legacy:importAll", JSON.stringify(payload)]);
const result = JSON.parse(out.slice(out.indexOf("{")));
console.log("Import :", JSON.stringify(result.stats));

if (result.passwords.length) {
  const file = join(dir, "passwords.jsonl");
  writeFileSync(file, result.passwords.map((r) => JSON.stringify(r)).join("\n") + "\n");
  convex(["import", "--component", "authPassword", "--table", "passwords", "--append", "-y", file]);
  console.log(`${result.passwords.length} mots de passe importés.`);
}
