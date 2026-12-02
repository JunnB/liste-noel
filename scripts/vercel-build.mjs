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

// 2. Construit Next.js avec l'URL du déploiement Convex correspondant.
execSync(
  'npx convex deploy --codegen disable --cmd "npm run build" --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL',
  { stdio: "inherit" },
);
