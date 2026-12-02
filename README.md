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
