"use client";

import { Check, Copy, EllipsisVertical, Layers, Plus, Share, Share2, Star } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { MiniButton, MiniEventHeader, MiniField, MiniHotte, MiniSheet, MiniTop, MiniWish, Tap, Typing } from "./Phone";

export type Platform = "android" | "iphone";

export type Step = {
  /** Ce qu'on dit, en grand, au-dessus du téléphone. */
  say: string;
  /** Une précision plus petite, facultative. */
  tip?: string;
  /** Pas de barre d'état (écran d'accueil du téléphone, navigateur…). */
  chrome?: "app" | "none";
  screen: (next: () => void) => React.ReactNode;
};

export type Chapter = {
  id: string;
  title: string;
  pitch: string;
  emoji: string;
  /** Les étapes, selon le téléphone quand ça change quelque chose. */
  steps: (p: Platform) => Step[];
  /** Le mot de la fin. */
  bravo: (p: Platform) => string;
};

/* ───────────────────────── Écrire ma liste ───────────────────────── */

function HomeScreen({ next }: { next: () => void }) {
  return (
    <>
      <MiniTop />
      <div className="px-4 pt-3">
        <p className="font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted">samedi 5 décembre</p>
        <p className="mt-1.5 font-display text-[1.9rem] leading-none">
          Bonjour <em>Mamie</em>.
        </p>
        <p className="mt-2 text-[0.78rem] text-muted">Plus que 19 jours avant « Noël 2026 ».</p>
        <p className="mt-6 font-display text-lg">Mes Noëls</p>
        <Tap onTap={next} label="Ouvrir Noël 2026" className="mt-3 w-full">
          <span className="flex min-h-40 flex-col justify-between rounded-[22px] bg-ink p-4 text-snow">
            <span className="w-max rounded-full bg-gold-soft px-2 py-0.5 text-[0.6rem] font-semibold text-ink">✦ J-19</span>
            <span>
              <span className="block font-display text-3xl leading-none">Noël 2026</span>
              <span className="mt-1 block text-[0.68rem] text-snow/70">Jeudi 24 décembre</span>
              <span className="mt-3 block text-right text-[0.68rem] text-snow/80">Ma liste : 0 envie</span>
            </span>
          </span>
        </Tap>
      </div>
    </>
  );
}

function AddWishSheet({ next, title, url }: { next: () => void; title: string; url?: string }) {
  const [ready, setReady] = useState(false);
  return (
    <MiniSheet title="Nouvelle envie" description="Plus c’est précis, plus c’est facile à offrir.">
      <MiniField label="L’envie">
        <Typing text={title} onDone={() => setReady(true)} />
      </MiniField>
      <MiniField label="Lien" hint="(facultatif)">
        {url ? <span className="break-all text-ink/80">{url}</span> : <span className="text-muted">https://…</span>}
      </MiniField>
      <MiniField label="Prix indicatif" hint="(facultatif)">
        {ready ? "35 €" : <span className="text-muted">35</span>}
      </MiniField>
      <Tap onTap={next} ready={ready} className="w-full">
        <MiniButton>Ajouter à ma liste</MiniButton>
      </Tap>
    </MiniSheet>
  );
}

const listChapter: Chapter = {
  id: "liste",
  title: "Écrire ma liste",
  pitch: "Ouvrir son Noël et ajouter ce qui ferait plaisir.",
  emoji: "📝",
  steps: () => [
    {
      say: "Voici l’accueil. Chaque Noël de la famille a sa grande carte. Touche « Noël 2026 » pour l’ouvrir.",
      tip: "Partout dans ce guide, le bouton à toucher brille en doré.",
      screen: (next) => <HomeScreen next={next} />,
    },
    {
      say: "Tu es dans « Ma liste » : ce que tu aimerais recevoir. Touche le gros bouton + pour écrire une envie.",
      screen: (next) => (
        <>
          <MiniEventHeader tab="ma-liste" />
          <div className="px-4 pt-4">
            <p className="font-display text-2xl">Ma liste</p>
            <p className="mt-1 text-[0.65rem] text-muted">Tu ne verras jamais ce qui est réservé. Promis.</p>
            <Tap onTap={next} label="Écris ta première envie" className="mt-4 w-full">
              <span className="flex min-h-36 flex-col justify-between rounded-[20px] border-2 border-dashed border-[var(--line-strong)] p-4">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-red text-snow">
                  <Plus size={18} aria-hidden />
                </span>
                <span>
                  <span className="block font-display text-xl">Écris ta première envie</span>
                  <span className="text-[0.68rem] text-muted">Un livre, une expérience, des chaussettes : tout compte.</span>
                </span>
              </span>
            </Tap>
          </div>
        </>
      ),
    },
    {
      say: "Écris ce qui te ferait plaisir. Le lien et le prix, c’est seulement si tu veux. Puis touche « Ajouter à ma liste ».",
      tip: "Plus c’est précis (couleur, taille…), plus c’est facile à offrir.",
      screen: (next) => (
        <>
          <MiniEventHeader tab="ma-liste" />
          <AddWishSheet next={next} title="Une écharpe en laine rouge" />
        </>
      ),
    },
    {
      say: "C’est dans ta liste ! Touche le petit cœur si tu y tiens beaucoup : la famille verra que c’est un coup de cœur.",
      screen: (next) => (
        <>
          <MiniEventHeader tab="ma-liste" />
          <div className="grid gap-2 px-4 pt-4">
            <p className="font-display text-2xl">Ma liste</p>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <MiniWish
                n={1}
                title="Une écharpe en laine rouge"
                price="35 €"
                heart={
                  <Tap onTap={next} round label="Coup de cœur" hand="bottom-left" className="-m-1 p-1">
                    <span className="text-lg leading-none text-ink/40">♡</span>
                  </Tap>
                }
              />
            </motion.div>
          </div>
        </>
      ),
    },
    {
      say: "Voilà ! Le crayon ✎ sert à corriger une envie. Et rassure-toi : tu ne sauras jamais qui t’offre quoi.",
      screen: () => (
        <>
          <MiniEventHeader tab="ma-liste" />
          <div className="grid gap-2 px-4 pt-4">
            <p className="font-display text-2xl">Ma liste</p>
            <MiniWish
              n={1}
              title="Une écharpe en laine rouge"
              price="35 €"
              heart={
                <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 12 }} className="text-lg leading-none text-red">
                  ♥
                </motion.span>
              }
            />
          </div>
        </>
      ),
    },
  ],
  bravo: () => "Tu sais écrire ta liste. Ajoute autant d’envies que tu veux, il n’y a pas de limite.",
};

/* ───────────────────────── Ajouter depuis un site ───────────────────────── */

function ShopPage({ share }: { share: React.ReactNode }) {
  return (
    <div className="flex-1 bg-snow">
      <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5">
        <span className="font-mono text-[0.7rem] font-bold tracking-tight">la-boutique.fr</span>
        <span className="flex items-center gap-2">{share}</span>
      </div>
      <div className="px-4 pt-3">
        <div className="grid h-28 place-items-center rounded-2xl bg-paper-2 text-6xl" aria-hidden>
          🧸
        </div>
        <p className="mt-3 text-[0.95rem] font-semibold leading-tight">Ours en peluche géant, 80 cm</p>
        <p className="mt-1 font-mono text-[0.85rem]">39,90 €</p>
        <div className="mt-3 rounded-full bg-[#f4c542] py-2 text-center text-[0.75rem] font-semibold">Ajouter au panier</div>
      </div>
    </div>
  );
}

/** L'adresse du site tel qu'on le voit dans Chrome (celle de l'app, pour s'y retrouver). */
function useHost() {
  const [host, setHost] = useState("liste-noel-alpha.vercel.app");
  useEffect(() => setHost(window.location.host), []);
  return host;
}

function ChromeBar({ menu }: { menu?: React.ReactNode }) {
  const url = useHost();
  return (
    <div className="flex items-center gap-2 bg-paper-2 px-3 pb-2 pt-8">
      <span className="flex-1 truncate rounded-full bg-snow px-3 py-1.5 font-mono text-[0.65rem] text-ink/70">🔒 {url}</span>
      {menu ?? (
        <span className="text-ink/60">
          <EllipsisVertical size={18} aria-hidden />
        </span>
      )}
    </div>
  );
}

function AppIcon({ label, color, glyph }: { label: string; color: string; glyph: React.ReactNode }) {
  return (
    <span className="flex w-14 flex-col items-center gap-1">
      <span className="grid h-12 w-12 place-items-center rounded-[14px] text-xl text-snow" style={{ background: color }}>
        {glyph}
      </span>
      <span className="w-full truncate text-center text-[0.58rem] leading-tight">{label}</span>
    </span>
  );
}

function Host() {
  return <span className="block text-[0.65rem] text-muted">{useHost()}</span>;
}

const sapinIcon = <Star size={22} className="text-gold" fill="currentColor" aria-hidden />;

function AddedScreen({ title, list = "Ma liste" }: { title: string; list?: string }) {
  return (
    <>
      <MiniTop />
      <div className="grid place-items-center px-5 pt-8 text-center">
        <motion.span
          initial={{ scale: 0.3, rotate: -40 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 14 }}
          className="grid h-14 w-14 place-items-center rounded-full bg-ink text-snow"
        >
          <Check size={26} strokeWidth={2.5} aria-hidden />
        </motion.span>
        <p className="mt-4 font-display text-[1.7rem] leading-none">
          Ajouté à <em>{list}</em>
        </p>
        <div className="mt-6 flex w-full items-center gap-3 rounded-[18px] bg-card p-3 text-left shadow-[0_0_0_1px_var(--line)]">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-paper-2 text-2xl" aria-hidden>
            🧸
          </span>
          <span className="text-[0.8rem] font-semibold leading-snug">{title}</span>
        </div>
        <p className="mt-5 text-[0.7rem] text-muted">Reviens sur le site et partage l’article suivant : il arrivera directement sur Ma liste.</p>
      </div>
    </>
  );
}

const androidSteps: Step[] = [
  {
    say: "À faire une seule fois : installer l’app. Ouvre Sous le sapin dans Chrome et touche les trois points ⋮ en haut à droite.",
    chrome: "none",
    screen: (next) => (
      <>
        <ChromeBar
          menu={
            <Tap onTap={next} round label="Menu" hand="bottom-left" className="p-1">
              <EllipsisVertical size={18} aria-hidden />
            </Tap>
          }
        />
        <div className="opacity-60">
          <MiniTop />
          <p className="px-4 pt-3 font-display text-[1.9rem] leading-none">
            Bonjour <em>Mamie</em>.
          </p>
        </div>
      </>
    ),
  },
  {
    say: "Dans le menu, touche « Ajouter à l’écran d’accueil ».",
    tip: "Selon le téléphone, c’est parfois écrit « Installer l’application ».",
    chrome: "none",
    screen: (next) => (
      <>
        <ChromeBar />
        <div className="relative flex-1 opacity-60">
          <MiniTop />
        </div>
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="absolute right-2 top-9 z-10 w-56 origin-top-right rounded-xl bg-snow py-1.5 text-[0.78rem] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.4)]"
        >
          {["Nouvel onglet", "Historique", "Favoris", "Partager…"].map((l) => (
            <p key={l} className="px-4 py-2 text-ink/80">
              {l}
            </p>
          ))}
          <Tap onTap={next} className="mx-1 w-[calc(100%-0.5rem)]" hand="bottom-left">
            <span className="block rounded-lg px-3 py-2 font-semibold">Ajouter à l’écran d’accueil</span>
          </Tap>
          <p className="px-4 py-2 text-ink/80">Paramètres</p>
        </motion.div>
      </>
    ),
  },
  {
    say: "Le téléphone demande confirmation. Touche « Installer ».",
    chrome: "none",
    screen: (next) => (
      <>
        <ChromeBar />
        <div className="absolute inset-0 z-10 grid place-items-center bg-ink/45 px-6">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-full rounded-2xl bg-snow p-5">
            <p className="text-[0.95rem] font-semibold">Installer l’application ?</p>
            <div className="mt-4 flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink">{sapinIcon}</span>
              <span className="text-[0.8rem]">
                Sous le sapin
                <Host />
              </span>
            </div>
            <div className="mt-5 flex justify-end gap-4 text-[0.8rem] font-semibold text-[#1a5fd0]">
              <span className="py-1.5">Annuler</span>
              <Tap onTap={next} hand="bottom-left">
                <span className="block rounded-full px-3 py-1.5">Installer</span>
              </Tap>
            </div>
          </motion.div>
        </div>
      </>
    ),
  },
  {
    say: "L’étoile Sous le sapin est sur ton écran d’accueil : c’est installé ! Touche-la pour continuer.",
    tip: "Désormais, ouvre l’app avec cette étoile, comme n’importe quelle application.",
    chrome: "none",
    screen: (next) => (
      <div className="flex-1 bg-gradient-to-b from-[#3d5a80] to-[#1d2d44] px-5 pt-14 text-snow">
        <p className="text-center font-display text-5xl">9:41</p>
        <p className="text-center text-[0.7rem] opacity-80">samedi 5 décembre</p>
        <div className="mt-10 grid grid-cols-4 gap-y-5">
          <AppIcon label="Téléphone" color="#34a853" glyph="📞" />
          <AppIcon label="Messages" color="#1a73e8" glyph="💬" />
          <AppIcon label="Photos" color="#f9ab00" glyph="🌼" />
          <AppIcon label="Chrome" color="#ea4335" glyph="🌐" />
          <AppIcon label="Météo" color="#4fc3f7" glyph="⛅" />
          <AppIcon label="WhatsApp" color="#25d366" glyph="✆" />
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.3 }}>
            <Tap onTap={next} label="Ouvrir Sous le sapin" hand="bottom-left">
              <AppIcon label="Sous le sapin" color="#0f2a20" glyph={sapinIcon} />
            </Tap>
          </motion.span>
        </div>
      </div>
    ),
  },
  {
    say: "Maintenant, le plus pratique : sur la page d’un article qui te plaît, touche le bouton « Partager ».",
    tip: "Ça marche sur n’importe quel site ou appli de magasin. Le bouton ressemble souvent à ces trois points reliés ; dans Chrome, il est aussi dans le menu ⋮ → « Partager… ».",
    chrome: "none",
    screen: (next) => (
      <>
        <div className="h-7 bg-snow" />
        <ShopPage
          share={
            <Tap onTap={next} round label="Partager" hand="bottom-left" className="p-1">
              <Share2 size={18} aria-hidden />
            </Tap>
          }
        />
      </>
    ),
  },
  {
    say: "Le téléphone propose des applis. Touche « Sous le sapin ».",
    tip: "Tu ne la vois pas ? Fais glisser la rangée d’applis vers la gauche, ou touche « Plus ».",
    chrome: "none",
    screen: (next) => (
      <>
        <div className="h-7 bg-snow" />
        <div className="relative flex-1">
          <ShopPage share={<Share2 size={18} aria-hidden />} />
          <div className="absolute inset-0 z-10 flex flex-col justify-end bg-ink/45">
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 28 }} className="rounded-t-3xl bg-snow p-4 pb-6">
              <div className="mx-auto mb-3 h-1 w-8 rounded-full bg-ink/15" aria-hidden />
              <p className="text-[0.75rem] font-semibold">Partager</p>
              <p className="truncate text-[0.6rem] text-muted">la-boutique.fr/ours-peluche-geant</p>
              <div className="mt-4 grid grid-cols-4 gap-y-4">
                <AppIcon label="WhatsApp" color="#25d366" glyph="✆" />
                <AppIcon label="Messages" color="#1a73e8" glyph="💬" />
                <AppIcon label="Gmail" color="#ea4335" glyph="✉" />
                <Tap onTap={next} label="Sous le sapin" hand="bottom-left">
                  <AppIcon label="Sous le sapin" color="#0f2a20" glyph={sapinIcon} />
                </Tap>
                <AppIcon label="Copier" color="#80868b" glyph={<Copy size={18} aria-hidden />} />
                <AppIcon label="Plus" color="#bdc1c6" glyph="…" />
              </div>
            </motion.div>
          </div>
        </div>
      </>
    ),
  },
  {
    say: "C’est ajouté à ta liste, avec le nom et la photo de l’article ! Les fois suivantes, ça ira directement au même endroit.",
    tip: "Pas la bonne liste ? L’app propose de la changer juste en dessous.",
    screen: () => <AddedScreen title="Ours en peluche géant, 80 cm" />,
  },
];

const iphoneSteps: Step[] = [
  {
    say: "Sur iPhone, on passe par « Copier ». Sur la page de l’article, touche le bouton Partager en bas de Safari.",
    tip: "C’est le petit carré avec une flèche vers le haut.",
    chrome: "none",
    screen: (next) => (
      <>
        <div className="h-7 bg-snow" />
        <ShopPage share={null} />
        <div className="flex items-center justify-around border-t border-[var(--line)] bg-paper-2 py-3 text-[#1a5fd0]">
          <span aria-hidden>‹</span>
          <span aria-hidden>›</span>
          <Tap onTap={next} round label="Partager" hand="top-left" className="p-1">
            <Share size={20} aria-hidden />
          </Tap>
          <span aria-hidden>📖</span>
          <span aria-hidden>⧉</span>
        </div>
      </>
    ),
  },
  {
    say: "Touche « Copier ». Le lien de l’article est gardé en mémoire.",
    chrome: "none",
    screen: (next) => (
      <>
        <div className="h-7 bg-snow" />
        <div className="relative flex-1">
          <ShopPage share={null} />
          <div className="absolute inset-0 z-10 flex flex-col justify-end bg-ink/45">
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 28 }} className="rounded-t-3xl bg-paper-2 p-3 pb-6">
              <p className="truncate px-1 text-[0.7rem] font-semibold">Ours en peluche géant, 80 cm</p>
              <div className="mt-3 grid divide-y divide-[var(--line)] overflow-hidden rounded-xl bg-snow text-[0.8rem]">
                <Tap onTap={next} className="w-full" hand="bottom-right">
                  <span className="flex items-center justify-between px-3 py-2.5 font-semibold">
                    Copier <Copy size={16} aria-hidden />
                  </span>
                </Tap>
                <span className="px-3 py-2.5 text-ink/70">Ajouter aux favoris</span>
                <span className="px-3 py-2.5 text-ink/70">Sur l’écran d’accueil</span>
              </div>
            </motion.div>
          </div>
        </div>
      </>
    ),
  },
  {
    say: "Ouvre Sous le sapin, va dans ton Noël, et touche « Ajouter une envie ».",
    screen: (next) => (
      <>
        <MiniEventHeader tab="ma-liste" />
        <div className="grid gap-2 px-4 pt-4">
          <div className="flex items-center justify-between">
            <p className="font-display text-2xl">Ma liste</p>
            <Tap onTap={next} hand="bottom-left">
              <MiniButton>
                <Plus size={14} aria-hidden /> Ajouter une envie
              </MiniButton>
            </Tap>
          </div>
          <MiniWish n={1} title="Une écharpe en laine rouge" price="35 €" />
        </div>
      </>
    ),
  },
  {
    say: "Garde le doigt appuyé une seconde sur la case « Lien ». Une bulle « Coller » apparaît : touche-la.",
    screen: (next) => (
      <>
        <MiniEventHeader tab="ma-liste" />
        <MiniSheet title="Nouvelle envie" description="Plus c’est précis, plus c’est facile à offrir.">
          <MiniField label="L’envie">
            <span className="text-muted">Un pull en laine, taille M</span>
          </MiniField>
          <div className="relative">
            <motion.span
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="absolute bottom-1.5 right-2 z-10"
            >
              <Tap onTap={next} hand="bottom-right">
                <span className="block rounded-lg bg-ink px-3 py-1.5 text-[0.75rem] font-semibold text-snow">Coller</span>
              </Tap>
            </motion.span>
            <MiniField label="Lien" hint="(facultatif)">
              <span className="text-muted">https://…</span>
            </MiniField>
          </div>
          <MiniButton className="opacity-50">Ajouter à ma liste</MiniButton>
        </MiniSheet>
      </>
    ),
  },
  {
    say: "Le lien est collé. Donne un petit nom à l’envie, puis touche « Ajouter à ma liste ».",
    screen: (next) => (
      <>
        <MiniEventHeader tab="ma-liste" />
        <AddWishSheet next={next} title="Ours en peluche géant" url="https://la-boutique.fr/ours-peluche-geant" />
      </>
    ),
  },
  {
    say: "C’est dans ta liste. La photo de l’article arrive toute seule quelques secondes plus tard.",
    tip: "Astuce : dans Safari, Partager → « Sur l’écran d’accueil » pose l’étoile Sous le sapin sur ton iPhone, pour l’ouvrir vite.",
    screen: () => <AddedScreen title="Ours en peluche géant" />,
  },
];

const siteChapter: Chapter = {
  id: "site",
  title: "Ajouter depuis un site",
  pitch: "Un article vu sur internet ? Il rejoint ta liste en deux gestes.",
  emoji: "🔗",
  steps: (p) => (p === "iphone" ? iphoneSteps : androidSteps),
  bravo: (p) =>
    p === "iphone"
      ? "Copier, puis coller dans « Lien » : c’est tout. Ça marche avec tous les sites."
      : "L’app est installée et tu sais partager un article vers ta liste. Ça marche avec tous les sites et les applis de magasin.",
};

/* ───────────────────────── Plusieurs liens ───────────────────────── */

const products = [
  { emoji: "🧸", name: "Ours en peluche", price: "39,90 €" },
  { emoji: "🚂", name: "Petit train en bois", price: "24,50 €" },
  { emoji: "🎨", name: "Coffret de peinture", price: "18,00 €" },
];

function CopyThree({ next }: { next: () => void }) {
  const [copied, setCopied] = useState<number[]>([]);
  const left = products.length - copied.length;
  return (
    <>
      <div className="h-7 bg-snow" />
      <div className="flex-1 bg-snow px-4">
        <p className="border-b border-[var(--line)] pb-2.5 font-mono text-[0.7rem] font-bold">la-boutique.fr</p>
        <div className="mt-3 grid gap-2.5">
          {products.map((p, i) => {
            const done = copied.includes(i);
            const isNext = !done && copied.length === i;
            return (
              <div key={p.name} className="flex items-center gap-3 rounded-2xl bg-paper p-2.5">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-paper-2 text-2xl" aria-hidden>
                  {p.emoji}
                </span>
                <span className="flex-1 text-[0.78rem] font-semibold leading-tight">
                  {p.name}
                  <span className="block font-mono font-normal text-muted">{p.price}</span>
                </span>
                {done ? (
                  <span className="flex items-center gap-1 text-[0.7rem] font-semibold text-moss">
                    <Check size={14} aria-hidden /> Copié
                  </span>
                ) : (
                  <Tap
                    onTap={() => {
                      const n = [...copied, i];
                      setCopied(n);
                      if (n.length === products.length) setTimeout(next, 700);
                    }}
                    ready={isNext}
                    hand="bottom-left"
                  >
                    <span className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[0.68rem] font-semibold ${isNext ? "bg-ink text-snow" : "bg-paper-2 text-ink/50"}`}>
                      <Copy size={12} aria-hidden /> Copier le lien
                    </span>
                  </Tap>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-center text-[0.7rem] text-muted">{left > 0 ? `Encore ${left} à copier` : "Les 3 liens sont copiés !"}</p>
      </div>
    </>
  );
}

const pasted = ["https://la-boutique.fr/ours-peluche", "https://la-boutique.fr/petit-train-bois", "https://la-boutique.fr/coffret-peinture"];

function PasteBox({ next }: { next: () => void }) {
  const [filled, setFilled] = useState(false);
  return (
    <>
      <MiniTop />
      <div className="px-4 pt-3">
        <p className="font-display text-[1.6rem] leading-none">
          Coller <em>plusieurs liens</em>
        </p>
        <p className="mt-1.5 text-[0.68rem] text-muted">Pour : Ma liste · Noël 2026</p>
        <div className="relative mt-4">
          {!filled && (
            <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="absolute left-4 top-3 z-10">
              <Tap onTap={() => setFilled(true)} hand="bottom-right">
                <span className="block rounded-lg bg-ink px-3 py-1.5 text-[0.75rem] font-semibold text-snow">Coller</span>
              </Tap>
            </motion.span>
          )}
          <div className="min-h-32 rounded-[12px] border-[1.5px] border-[var(--line)] bg-snow p-3 font-mono text-[0.62rem] leading-relaxed">
            {filled ? (
              pasted.map((l, i) => (
                <motion.p key={l} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }} className="truncate">
                  {l}
                </motion.p>
              ))
            ) : (
              <span className="text-muted">
                <br />
                <br />
                Liens ou idées, un par ligne
              </span>
            )}
          </div>
        </div>
        {filled && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-4">
            <Tap onTap={next} className="w-full">
              <MiniButton>Ajouter les 3 envies</MiniButton>
            </Tap>
          </motion.div>
        )}
      </div>
    </>
  );
}

const bulkChapter: Chapter = {
  id: "plusieurs",
  title: "Plusieurs liens d’un coup",
  pitch: "Faire son tour sur un site, puis tout ajouter en une fois.",
  emoji: "🛍️",
  steps: () => [
    {
      say: "Plusieurs articles te plaisent sur un site ? Pour chacun, copie son lien. Essaie : touche « Copier le lien » sur les trois.",
      tip: "Sur un vrai site : Partager → « Copier » (ou « Copier le lien »).",
      chrome: "none",
      screen: (next) => <CopyThree next={next} />,
    },
    {
      say: "Ensuite, dans Sous le sapin, sur ta liste, touche « Coller plusieurs liens ».",
      screen: (next) => (
        <>
          <MiniEventHeader tab="ma-liste" />
          <div className="grid gap-2 px-4 pt-4">
            <p className="font-display text-2xl">Ma liste</p>
            <Tap onTap={next} className="w-full" hand="bottom-left">
              <MiniButton tone="ghost">
                <Layers size={14} aria-hidden /> Coller plusieurs liens
              </MiniButton>
            </Tap>
            <MiniButton className="opacity-60">
              <Plus size={14} aria-hidden /> Ajouter une envie
            </MiniButton>
            <MiniWish n={1} title="Une écharpe en laine rouge" price="35 €" />
          </div>
        </>
      ),
    },
    {
      say: "Garde le doigt appuyé dans la grande case, touche « Coller », puis « Ajouter ».",
      tip: "Tu peux aussi écrire des idées sans lien, une par ligne : « un vélo rouge ».",
      screen: (next) => <PasteBox next={next} />,
    },
    {
      say: "Les trois sont dans ta liste. Les noms et les photos se remplissent tout seuls.",
      screen: () => (
        <>
          <MiniEventHeader tab="ma-liste" />
          <div className="grid gap-2 px-4 pt-4">
            <p className="font-display text-2xl">Ma liste</p>
            <MiniWish n={1} title="Une écharpe en laine rouge" price="35 €" />
            {products.map((p, i) => (
              <motion.div key={p.name} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.15 }}>
                <MiniWish n={i + 2} title={p.name} price={p.price} site="la-boutique.fr" />
              </motion.div>
            ))}
          </div>
        </>
      ),
    },
  ],
  bravo: () => "Copier, copier, copier… puis tout coller d’un coup. Pratique pour les listes de jouets des petits !",
};

/* ───────────────────────── Offrir ───────────────────────── */

const people = [
  { name: "Papa", color: "#b5862b" },
  { name: "Léa", color: "#c2361f" },
  { name: "Tom", color: "#3f6049" },
];

function PeopleRow({ pick, active }: { pick?: () => void; active?: string }) {
  return (
    <div className="flex gap-1.5 px-3 pt-3">
      {people.map((p) => {
        const chip = (
          <span className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-[0.72rem] font-semibold ${active === p.name ? "bg-ink text-snow" : "bg-card shadow-[0_0_0_1px_var(--line)]"}`}>
            <span className="grid h-6 w-6 place-items-center rounded-full text-[0.6rem] text-snow" style={{ background: p.color }}>
              {p.name[0]}
            </span>
            {p.name}
          </span>
        );
        return p.name === "Léa" && pick ? (
          <Tap key={p.name} onTap={pick} round hand="bottom-left">
            {chip}
          </Tap>
        ) : (
          <span key={p.name}>{chip}</span>
        );
      })}
    </div>
  );
}

function GiftCard({ emoji, title, price, children }: { emoji: string; title: string; price: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[18px] bg-card p-3 shadow-[0_0_0_1px_var(--line)]">
      <div className="flex items-center gap-2.5">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-paper-2 text-xl" aria-hidden>
          {emoji}
        </span>
        <span className="flex-1 font-display text-[0.85rem] leading-tight">
          {title}
          <span className="block font-mono text-[0.65rem] text-muted">{price}</span>
        </span>
      </div>
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

function ClaimButtons({ solo, group }: { solo?: () => void; group?: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {solo ? (
        <Tap onTap={solo} className="w-full" hand="bottom-left">
          <MiniButton tone="ink">🎁 Je l’offre</MiniButton>
        </Tap>
      ) : (
        <MiniButton tone="ink">🎁 Je l’offre</MiniButton>
      )}
      {group ? (
        <Tap onTap={group} className="w-full" hand="bottom-left">
          <MiniButton tone="ghost">👥 À plusieurs</MiniButton>
        </Tap>
      ) : (
        <MiniButton tone="ghost">👥 À plusieurs</MiniButton>
      )}
    </div>
  );
}

const mine = (
  <p className="flex items-center gap-1.5 rounded-xl bg-moss-soft px-2.5 py-2 text-[0.72rem]">
    <Check size={14} className="text-moss" aria-hidden /> <strong>Tu l’offres</strong>
  </p>
);

function LeaList({ first, second }: { first: React.ReactNode; second: React.ReactNode }) {
  return (
    <>
      <MiniEventHeader tab="offrir" />
      <PeopleRow active="Léa" />
      <div className="grid gap-2.5 px-3 pt-3">
        <p className="font-display text-xl">
          Pour <em>Léa</em>
        </p>
        <GiftCard emoji="📚" title="Un livre de cuisine" price="25 €">
          {first}
        </GiftCard>
        <GiftCard emoji="🚲" title="Un vélo de ville" price="240 €">
          {second}
        </GiftCard>
      </div>
    </>
  );
}

const giveChapter: Chapter = {
  id: "offrir",
  title: "Offrir un cadeau",
  pitch: "Réserver un cadeau, seul ou en se cotisant, sans doublon.",
  emoji: "🎁",
  steps: () => [
    {
      say: "Pour voir les listes des autres, touche le gros bouton « Offrir », en haut de ton Noël.",
      screen: (next) => (
        <>
          <MiniEventHeader
            tab="ma-liste"
            offrirTap={
              <Tap onTap={next} round hand="bottom-right">
                <span className="flex min-h-9 items-center justify-center rounded-full bg-snow px-3 text-[0.75rem] font-semibold text-ink">🎁 Offrir · 3</span>
              </Tap>
            }
          />
          <div className="grid gap-2 px-4 pt-6 opacity-60">
            <p className="font-display text-2xl">Ma liste</p>
            <MiniWish n={1} title="Une écharpe en laine rouge" price="35 €" />
          </div>
        </>
      ),
    },
    {
      say: "Voici la famille. Touche la personne à gâter : essaie avec Léa.",
      tip: "Le petit cercle doré autour de chacun montre combien de ses envies sont déjà prises.",
      screen: (next) => (
        <>
          <MiniEventHeader tab="offrir" />
          <PeopleRow pick={next} />
          <p className="px-4 pt-10 text-center text-[0.75rem] text-muted">Choisis quelqu’un pour voir sa liste.</p>
        </>
      ),
    },
    {
      say: "Le livre de cuisine, tu l’achètes toi-même ? Touche « Je l’offre ».",
      tip: "Les autres verront qu’il est pris, donc pas de doublon. Léa, elle, ne saura rien.",
      screen: (next) => <LeaList first={<ClaimButtons solo={next} />} second={<ClaimButtons />} />,
    },
    {
      say: "Touche « C’est moi qui l’offre » pour confirmer.",
      tip: "Le prix réel sert seulement à suivre ton budget.",
      screen: (next) => (
        <>
          <LeaList first={<ClaimButtons />} second={<ClaimButtons />} />
          <MiniSheet title="Je l’offre" description="Tu t’occupes seul de « Un livre de cuisine ». Les autres le verront comme réservé, Léa non.">
            <MiniField label="Prix réel" hint="(facultatif)">
              25 €
            </MiniField>
            <Tap onTap={next} className="w-full">
              <MiniButton>C’est moi qui l’offre</MiniButton>
            </Tap>
          </MiniSheet>
        </>
      ),
    },
    {
      say: "C’est réservé à ton nom. Pour le vélo, trop cher pour une seule personne, touche « À plusieurs » : on se cotise.",
      screen: (next) => <LeaList first={mine} second={<ClaimButtons group={next} />} />,
    },
    {
      say: "Tu achèteras le vélo, et les autres te rembourseront leur part. Touche « Lancer le cadeau commun ».",
      tip: "« Ma part », c’est ce que tu mets toi-même.",
      screen: (next) => (
        <>
          <LeaList first={mine} second={<ClaimButtons />} />
          <MiniSheet title="Lancer un cadeau commun" description="Tu achètes « Un vélo de ville » et les autres te remboursent leur part.">
            <MiniField label="Prix réel">240 €</MiniField>
            <MiniField label="Ma part">
              <Typing text="60 €" />
            </MiniField>
            <Tap onTap={next} className="w-full">
              <MiniButton>Lancer le cadeau commun</MiniButton>
            </Tap>
          </MiniSheet>
        </>
      ),
    },
    {
      say: "Les autres touchent « Participer » pour ajouter leur part. Tout ce que tu offres est rangé dans « Ma hotte », en haut : touche-la.",
      screen: (next) => (
        <>
          <div className="bg-ink pb-2 text-snow">
            <MiniTop
              tone="snow"
              hotte={
                <Tap onTap={next} round hand="bottom-left">
                  <MiniHotte snow />
                </Tap>
              }
            />
          </div>
          <PeopleRow active="Léa" />
          <div className="grid gap-2.5 px-3 pt-3">
            <GiftCard emoji="📚" title="Un livre de cuisine" price="25 €">
              {mine}
            </GiftCard>
            <GiftCard emoji="🚲" title="Un vélo de ville" price="240 €">
              <p className="text-[0.72rem] font-semibold">Cadeau commun</p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2">
                <motion.span className="block h-full rounded-full bg-gold" initial={{ width: 0 }} animate={{ width: "25%" }} transition={{ duration: 0.8, delay: 0.2 }} />
              </div>
              <p className="mt-1.5 text-[0.68rem] text-red-2">Reste 180 €</p>
            </GiftCard>
          </div>
        </>
      ),
    },
    {
      say: "Ta hotte : tous tes cadeaux, ce qu’il reste à acheter, et qui te doit quoi pour les cadeaux communs.",
      screen: () => (
        <>
          <MiniTop />
          <div className="px-4 pt-3">
            <p className="font-display text-[1.9rem] leading-none">Ma hotte</p>
            <div className="mt-4 flex gap-6 text-[0.65rem]">
              <span>
                <span className="block text-muted">Mon budget</span>
                <span className="font-display text-xl">265 €</span>
              </span>
              <span>
                <span className="block text-muted">On me doit</span>
                <span className="font-display text-xl text-moss">180 €</span>
              </span>
            </div>
            <div className="mt-4 grid gap-2">
              <GiftCard emoji="📚" title="Un livre de cuisine · pour Léa" price="25 €">
                <span className="text-[0.68rem] text-muted">☐ À acheter</span>
              </GiftCard>
              <GiftCard emoji="🚲" title="Un vélo de ville · pour Léa" price="240 € · ta part 60 €">
                <span className="text-[0.68rem] text-muted">☐ À acheter · cadeau commun</span>
              </GiftCard>
            </div>
          </div>
        </>
      ),
    },
  ],
  bravo: () => "Tu sais réserver un cadeau, seul ou à plusieurs. Et personne ne gâche la surprise : chacun ne voit jamais ce qu’on lui offre.",
};

export const chapters: Chapter[] = [listChapter, siteChapter, bulkChapter, giveChapter];

