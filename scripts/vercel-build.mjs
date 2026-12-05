// Build Vercel : déploie les fonctions Convex puis construit Next.js avec
// l'URL du déploiement Convex correspondant (production ou preview).
import { execSync } from "node:child_process";

if (!process.env.CONVEX_DEPLOY_KEY) {
  console.error(
    "CONVEX_DEPLOY_KEY manquant : ajoute l'intégration Convex au projet Vercel.",
  );
  process.exit(1);
}

// 1. Pousse les fonctions et génère convex/_generated (non versionné),
//    dont le front a besoin pour compiler.
execSync("npx convex deploy", { stdio: "inherit" });

// Import ponctuel de l'ancienne base Supabase : activé par LEGACY_IMPORT=1
// (ou "dry" pour seulement compter) quand le store Supabase est connecté au
// projet (POSTGRES_URL_NON_POOLING). Rejouable sans doublon.
if (process.env.LEGACY_IMPORT === "1" || process.env.LEGACY_IMPORT === "dry") {
  execSync("node scripts/legacy-import.mjs", { stdio: "inherit" });
}

// Anciens Noëls importés avec la date du Noël à venir : on les remet à leur
// année. Sans effet une fois fait ; sans gravité si ça échoue.
if (process.env.POSTGRES_URL_NON_POOLING || process.env.LEGACY_DATABASE_URL) {
  try {
    execSync("node scripts/legacy-dates.mjs", { stdio: "inherit" });
  } catch {
    console.warn("Dates des anciens Noëls : correction non lancée.");
  }
}

// Aperçus manquants (envies importées, sites mieux reconnus) : cherchés en
// tâche de fond. Sans gravité si ça échoue.
try {
  const target =
    process.env.CONVEX_DEPLOY_KEY.startsWith("preview:") && process.env.VERCEL_GIT_COMMIT_REF
      ? ` --preview-name ${JSON.stringify(process.env.VERCEL_GIT_COMMIT_REF)}`
      : "";
  execSync(`npx convex run previews:backfill${target}`, { stdio: "inherit" });
} catch {
  console.warn("Aperçus : rattrapage non lancé.");
}

// Prix des envies ajoutées par lien : PRICE_SCAN=dry fait le bilan sans rien
// écrire (visible dans les logs du build), PRICE_SCAN=apply remplit les prix
// vides. Sans gravité si ça échoue.
if (process.env.PRICE_SCAN === "dry" || process.env.PRICE_SCAN === "apply") {
  try {
    const apply = process.env.PRICE_SCAN === "apply";
    execSync(`npx convex run priceScan:scan '${JSON.stringify({ apply })}'`, { stdio: "inherit" });
  } catch {
    console.warn("Prix : rattrapage non lancé.");
  }
}

// 2. Construit Next.js avec l'URL du déploiement Convex correspondant.
execSync(
  'npx convex deploy --codegen disable --cmd "npm run build" --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL',
  { stdio: "inherit" },
);
