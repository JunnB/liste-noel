// Remet à leur vraie année les Noëls venus de l'ancienne base : le premier
// import leur a tous donné le Noël à venir. Lit la date de création de chaque
// Noël dans l'ancienne base et appelle legacy:fixEventDates, qui ne touche
// qu'aux Noëls jamais redatés à la main. Rejouable, sans effet une fois fait.
//
//   POSTGRES_URL_NON_POOLING=postgres://… CONVEX_DEPLOY_KEY=… node scripts/legacy-dates.mjs
import { execFileSync } from "node:child_process";
import pg from "pg";

const raw = process.env.LEGACY_DATABASE_URL ?? process.env.POSTGRES_URL_NON_POOLING;
if (!raw) throw new Error("LEGACY_DATABASE_URL (ou POSTGRES_URL_NON_POOLING) manquant");
const url = new URL(raw);
url.searchParams.delete("sslmode");
const local = ["localhost", "127.0.0.1"].includes(url.hostname);

const db = new pg.Client({ connectionString: url.toString(), ssl: local ? false : { rejectUnauthorized: false } });
await db.connect();
const rows = (await db.query(`select id, "createdAt" from "Event"`)).rows;
await db.end();

const christmasEveOf = (d) => {
  const t = new Date(d).getTime();
  let year = new Date(t).getUTCFullYear();
  if (t > Date.UTC(year, 11, 25, 23)) year += 1;
  return Date.UTC(year, 11, 24, 12);
};
const events = rows.map((r) => ({ id: r.id, date: christmasEveOf(r.createdAt) }));

const target =
  process.env.CONVEX_DEPLOY_KEY?.startsWith("preview:") && process.env.VERCEL_GIT_COMMIT_REF
    ? ["--preview-name", process.env.VERCEL_GIT_COMMIT_REF]
    : [];
const out = execFileSync("npx", ["convex", "run", ...target, "legacy:fixEventDates", JSON.stringify({ events })], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
});
console.log(`Dates des anciens Noëls : ${out.trim()} corrigée(s) sur ${events.length}.`);
