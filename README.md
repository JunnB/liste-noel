# Sous le sapin 🎄

Les listes de Noël de la famille : chacun écrit ses envies, les autres s'organisent
en secret pour les offrir, seuls ou à plusieurs.

- **Next.js 16** (App Router) + **Tailwind CSS 4** + **Motion**
- **Convex** pour la base de données, le temps réel et l'authentification (`@convex-dev/auth`, identifiant + mot de passe)

## Développement

```bash
npm install
npx convex dev        # crée/relie un déploiement Convex et écrit .env.local
npm run dev           # http://localhost:3000
```

## Déploiement

Vercel lance `npm run build:vercel`, qui déploie les fonctions Convex puis construit
Next.js avec l'URL Convex du bon environnement. Il faut la variable
`CONVEX_DEPLOY_KEY` (posée par l'intégration Convex du Marketplace Vercel).

## Règles métier

- Le propriétaire d'une liste ne voit jamais ce qui est réservé, ni les idées surprises.
- Une envie a au plus une réservation : « Je l'offre » (seul) ou un cadeau commun.
- Dans un cadeau commun, celui qui le lance achète ; les autres lui doivent leur part.
- Si le propriétaire retire une envie déjà réservée, elle est archivée et les acheteurs sont prévenus.
- Un parent peut tenir la liste d'un enfant (profil sans compte). Il ne voit pas les réservations quand il l'édite, mais peut lui offrir ses envies depuis « Offrir ».
- Les liens des envies sont enrichis en tâche de fond d'une image d'aperçu (Open Graph), sans jamais appeler d'adresse interne.
- La cloche regroupe les nouvelles (arrivées, cadeaux communs, remboursements, envies retirées). Aucune ne dévoile à quelqu'un ce qu'on lui offre.

## Import de l'ancienne base (Supabase)

Les comptes, Noëls, listes, réservations et dettes de l'ancienne version
(Prisma + better-auth) s'importent avec `scripts/legacy-import.mjs`. Sur Vercel,
connecter le store Supabase au projet puis mettre `LEGACY_IMPORT=dry` (compter)
ou `LEGACY_IMPORT=1` (importer) : le build lance l'import. Les mots de passe
scrypt d'origine restent valables. L'import est rejouable sans doublon.
