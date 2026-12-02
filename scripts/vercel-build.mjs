// Build Vercel : déploie les fonctions Convex puis construit Next.js avec
// l'URL du déploiement Convex correspondant (production ou preview).
import { execSync } from "node:child_process";

if (!process.env.CONVEX_DEPLOY_KEY) {
  console.error(
    "CONVEX_DEPLOY_KEY manquant : ajoute l'intégration Convex au projet Vercel.",
  );
  process.exit(1);
}

execSync(
  'npx convex deploy --cmd "npm run build" --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL',
  { stdio: "inherit" },
);
