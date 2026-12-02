"use client";

import { ArrowRight, Check, EyeOff, Gift, Heart, Link2, Users } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { daysUntil } from "@/lib/format";
import { Logo, Star } from "./Logo";
import { Snow } from "./Snow";

const WISHES = [
  "Un vinyle de Barbara",
  "Des chaussettes vraiment chaudes",
  "Le dernier Astérix",
  "Un cours de poterie",
  "Une théière en fonte",
  "Des écouteurs sans fil",
  "Un pull qui gratte pas",
  "Une nuit au chalet",
  "Le Lego Titanic",
  "Un abonnement au ciné",
];

function nextEve() {
  const now = new Date();
  let y = now.getFullYear();
  if (now.getMonth() === 11 && now.getDate() > 25) y += 1;
  return Date.UTC(y, 11, 24, 12);
}

const words = (s: string) => s.split(" ");

export function Landing() {
  const days = Math.max(0, daysUntil(nextEve()));
  const hero = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const tagsY = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const bigY = useTransform(scrollYProgress, [0, 1], [0, 80]);

  return (
    <div className="overflow-x-clip">
      {/* ───────────── Héros ───────────── */}
      <section ref={hero} className="relative isolate min-h-[100svh] overflow-hidden bg-ink text-snow">
        <Snow density={70} />
        <div
          aria-hidden
          className="absolute -right-40 -top-40 -z-10 h-[38rem] w-[38rem] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, #b5862b 0%, transparent 60%)" }}
        />
        <header className="relative z-10 mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo tone="snow" />
          <Link href="/connexion" className="btn btn-sm text-snow/85 hover:bg-snow/10 hover:text-snow">
            Se connecter
          </Link>
        </header>

        <div id="contenu" className="relative z-10 mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-10 sm:px-6 md:pt-16 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="eyebrow mb-6 flex items-center gap-2 text-gold-soft"
            >
              <Star className="h-3.5 w-3.5 animate-twinkle text-gold" /> Noël {new Date(nextEve()).getUTCFullYear()} · J–{days}
            </motion.p>
            <h1 className="display-xl">
              {[...words("Ce qu’ils veulent"), "vraiment,", ...words("sous le sapin.")].map((w, i) => (
                <motion.span
                  key={i}
                  className={`inline-block ${w === "vraiment," ? "italic text-gold-soft" : ""}`}
                  initial={{ opacity: 0, y: "0.5em", rotate: 4 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  transition={{ delay: 0.15 + i * 0.07, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                >
                  {w}
                </motion.span>
              )).flatMap((el, i) => (i === 0 ? [el] : [" ", el]))}
            </h1>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9, duration: 0.8 }}
              className="mt-8 max-w-xl text-lg leading-relaxed text-snow/80"
            >
              Chacun écrit sa liste. Les autres réservent en secret, seuls ou à plusieurs. Fini les doublons et les
              « tu lui offres quoi, toi ? » sur le groupe de la famille.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.05, duration: 0.8 }}
              className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <Link href="/connexion?mode=inscription" className="btn btn-primary h-14 px-7 text-base">
                Créer notre Noël <ArrowRight size={18} aria-hidden />
              </Link>
              <JoinWithCode />
            </motion.div>
          </div>

          <motion.div style={{ y: tagsY }} className="relative mx-auto h-[25rem] w-full max-w-sm sm:h-[28rem]" aria-hidden>
            <GiftTag
              className="left-0 top-4 -rotate-6"
              delay={0.5}
              title="Le Lego Titanic"
              price="680 €"
              status={<span className="chip bg-gold-soft text-ink">Cagnotte · 4 personnes</span>}
              progress={0.72}
            />
            <GiftTag
              className="right-0 top-36 rotate-[5deg]"
              delay={0.7}
              title="Un vinyle de Barbara"
              price="32 €"
              status={
                <span className="chip bg-moss-soft text-moss">
                  <Check size={12} /> Offert par Mamie
                </span>
              }
            />
            <GiftTag
              className="bottom-0 left-6 -rotate-2"
              delay={0.9}
              title="Une théière en fonte"
              price="45 €"
              status={<span className="chip bg-red-soft text-red-2">Libre</span>}
              favorite
            />
          </motion.div>
        </div>

        <motion.div
          style={{ y: bigY }}
          aria-hidden
          className="pointer-events-none absolute -bottom-16 right-0 select-none font-display text-[38vw] leading-none tracking-[-0.06em] text-snow/[0.04] lg:text-[26vw]"
        >
          {days}
        </motion.div>
      </section>

      {/* ───────────── Bandeau d'envies ───────────── */}
      <section aria-label="Exemples d'envies" className="border-y border-[var(--line)] bg-paper-2 py-5">
        <div className="flex w-max animate-marquee gap-10 whitespace-nowrap font-display text-2xl italic text-ink/80 sm:text-3xl">
          {[...WISHES, ...WISHES].map((w, i) => (
            <span key={i} className="flex items-center gap-10">
              {w} <Star className="h-4 w-4 not-italic text-red" />
            </span>
          ))}
        </div>
      </section>

      {/* ───────────── Comment ça marche ───────────── */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
        <Reveal>
          <p className="eyebrow mb-4 text-red">Comment ça marche</p>
          <h2 className="display-lg max-w-3xl">
            Trois gestes, et toute la famille est <em>au diapason</em>.
          </h2>
        </Reveal>
        <ol className="mt-16 grid gap-px overflow-hidden rounded-[28px] bg-[var(--line)] md:grid-cols-3">
          {[
            {
              n: "01",
              icon: Heart,
              t: "Écris ta liste",
              d: "Un titre, un lien, un prix si tu veux. Marque tes coups de cœur pour guider les autres.",
            },
            {
              n: "02",
              icon: Link2,
              t: "Invite tes proches",
              d: "Un lien ou un code de six lettres. Chacun a sa propre liste dans le même Noël.",
            },
            {
              n: "03",
              icon: Gift,
              t: "Offrez en secret",
              d: "« Je l'offre » ou « On se le partage » : la cagnotte calcule qui rembourse qui. Toi, tu ne vois rien.",
            },
          ].map((s, i) => (
            <Reveal key={s.n} delay={i * 0.12} as="li" className="group bg-card p-8 sm:p-10">
              <div className="flex items-start justify-between">
                <span className="font-display text-6xl italic text-ink/15 transition-colors duration-500 group-hover:text-red">
                  {s.n}
                </span>
                <s.icon className="mt-2 text-ink/40" size={22} aria-hidden />
              </div>
              <h3 className="mt-10 text-3xl">{s.t}</h3>
              <p className="mt-3 leading-relaxed text-muted">{s.d}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* ───────────── La promesse du secret ───────────── */}
      <section className="bg-paper-2/60 py-24 sm:py-32">
        <div className="mx-auto grid max-w-6xl gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <p className="eyebrow mb-4 text-red">La règle d’or</p>
            <h2 className="display-lg">
              Ta liste reste <em>une surprise</em>. Pour toi aussi.
            </h2>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
              Tu ne sais jamais ce qui est réservé sur ta liste, ni par qui. Tes proches peuvent même y glisser des
              idées surprises que tu ne verras pas.
            </p>
          </Reveal>
          <Reveal delay={0.15} className="grid gap-4 sm:grid-cols-2">
            <div className="card p-6">
              <p className="eyebrow mb-5 flex items-center gap-2 text-muted">
                <EyeOff size={14} aria-hidden /> Ce que tu vois
              </p>
              {["Une théière en fonte", "Un vinyle de Barbara", "Le Lego Titanic"].map((t) => (
                <div key={t} className="border-t border-[var(--line)] py-3 font-display text-lg">
                  {t}
                </div>
              ))}
            </div>
            <div className="card bg-ink p-6 text-snow sm:translate-y-8">
              <p className="eyebrow mb-5 flex items-center gap-2 text-gold-soft">
                <Users size={14} aria-hidden /> Ce que voient les autres
              </p>
              {[
                ["Une théière en fonte", "Libre"],
                ["Un vinyle de Barbara", "Mamie"],
                ["Le Lego Titanic", "72 %"],
                ["Une écharpe (surprise)", "Léa"],
              ].map(([t, s]) => (
                <div key={t} className="flex items-center justify-between gap-3 border-t border-snow/15 py-3">
                  <span className="font-display text-lg">{t}</span>
                  <span className="text-xs text-gold-soft">{s}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────────── Appel final ───────────── */}
      <section className="relative isolate overflow-hidden bg-red text-snow">
        <Snow density={40} />
        <div className="relative mx-auto max-w-6xl px-4 py-24 text-center sm:px-6 sm:py-32">
          <Reveal>
            <h2 className="display-xl">
              J–{days}. <em>On s’y met&nbsp;?</em>
            </h2>
            <p className="mx-auto mt-6 max-w-md text-lg text-snow">Gratuit, sans pub, et prêt en une minute.</p>
            <Link href="/connexion?mode=inscription" className="btn btn-snow mt-10 h-14 px-8 text-base">
              Créer notre Noël <ArrowRight size={18} aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-10 text-sm text-muted sm:flex-row sm:px-6">
        <Logo />
        <p>Fait en famille, pour les familles.</p>
      </footer>
    </div>
  );
}

function JoinWithCode() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const router = useRouter();
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn h-14 px-7 text-base text-snow shadow-[inset_0_0_0_1.5px_rgba(255,253,248,.35)] hover:bg-snow/10">
        J’ai un code d’invitation
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const c = code.replace(/[^a-zA-Z0-9]/g, "");
        if (c.length >= 6) router.push(`/rejoindre/${c.toUpperCase()}`);
      }}
      className="flex h-14 items-center gap-2 rounded-full bg-snow/10 p-1.5 pl-5 shadow-[inset_0_0_0_1.5px_rgba(255,253,248,.35)]"
    >
      <label htmlFor="landing-code" className="sr-only">
        Code d’invitation
      </label>
      <input
        id="landing-code"
        autoFocus
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="ABC-123"
        maxLength={8}
        autoComplete="off"
        className="w-28 bg-transparent font-mono uppercase tracking-widest text-snow placeholder:text-snow/45 focus:outline-none"
      />
      <button className="btn btn-snow btn-sm h-11" aria-label="Rejoindre">
        <ArrowRight size={18} aria-hidden />
      </button>
    </form>
  );
}

function GiftTag({
  className,
  title,
  price,
  status,
  progress,
  favorite,
  delay,
}: {
  className: string;
  title: string;
  price: string;
  status: React.ReactNode;
  progress?: number;
  favorite?: boolean;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, type: "spring", stiffness: 120, damping: 16 }}
      whileHover={{ rotate: 0, scale: 1.04 }}
      className={`absolute w-64 rounded-[22px] bg-card p-5 text-ink shadow-[0_30px_60px_-25px_rgba(0,0,0,.6)] ${className}`}
    >
      <div className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-ink shadow-[inset_0_0_0_3px_var(--color-gold)]" />
      <div className="flex items-start justify-between gap-2">
        <p className="font-display text-xl leading-tight">{title}</p>
        {favorite && <Heart size={16} className="mt-1 shrink-0 fill-red text-red" />}
      </div>
      <p className="mt-1 font-mono text-sm text-muted">{price}</p>
      <div className="mt-4">{status}</div>
      {progress !== undefined && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper-2">
          <motion.div
            className="h-full rounded-full bg-gold"
            initial={{ width: 0 }}
            animate={{ width: `${progress * 100}%` }}
            transition={{ delay: delay + 0.6, duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
      )}
    </motion.div>
  );
}

export function Reveal({
  children,
  delay = 0,
  className = "",
  as = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li";
}) {
  const Comp = as === "li" ? motion.li : motion.div;
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ delay, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </Comp>
  );
}
