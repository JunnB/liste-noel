// Importe l'ancienne base (Prisma + better-auth, Postgres) dans Convex.
//
//   LEGACY_DATABASE_URL=postgres://… CONVEX_DEPLOY_KEY=… node scripts/legacy-import.mjs [--dry-run]
//
// `pg` n'est pas une dépendance de l'app : npm i --no-save pg avant de lancer.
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

const dryRun = process.argv.includes("--dry-run");
const url = process.env.LEGACY_DATABASE_URL;
if (!url) throw new Error("LEGACY_DATABASE_URL manquant");

const db = new pg.Client({ connectionString: url, ssl: url.includes("localhost") ? false : { rejectUnauthorized: false } });
await db.connect();
const q = async (sql) => (await db.query(sql)).rows;

const users = await q(`
  select u.id, u.email, u.name, a.password as hash
  from "User" u
  left join "Account" a on a."userId" = u.id and a."providerId" = 'credential'
  order by u."createdAt"`);
const events = await q(`
  select e.id, e.title, e.description, e."creatorId",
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

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
const payload = {
  users: users.map((u) => clean(u)),
  events: events.map((e) => clean(e)),
  items: items.map((i) => clean(i)),
  contributions: contributions.map((c) => clean({ ...c, amount: Number(c.amount), totalPrice: c.totalPrice === null ? null : Number(c.totalPrice) })),
  debts,
};
console.log(
  `Ancienne base : ${users.length} comptes (${users.filter((u) => u.hash).length} avec mot de passe), ` +
    `${events.length} Noëls, ${items.length} envies, ${contributions.length} participations, ${debts.length} dettes.`,
);
if (dryRun) process.exit(0);

const dir = mkdtempSync(join(tmpdir(), "legacy-"));
const convex = (args) => execFileSync("npx", ["convex", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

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
