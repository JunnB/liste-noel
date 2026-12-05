"use client";

import { useConvexAuth } from "convex/react";
import { ArrowLeft, ArrowRight, Check, Compass, Download, RotateCcw, Smartphone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo, Star } from "../Logo";
import { chapters, type Chapter, type Platform } from "./chapters";
import { Phone } from "./Phone";
import { useTour } from "../tour/Tour";

const DONE_KEY = "guide:fait";

function readDone(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function guessPlatform(): Platform {
  if (typeof navigator === "undefined") return "android";
  const ua = navigator.userAgent;
  // Les iPad récents se présentent comme des Mac tactiles.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iphone" : "android";
}

/**
 * Le petit guide : chaque chapitre se pratique sur un faux téléphone.
 * On touche ce qui brille, l'écran suit. Rien n'est enregistré.
 */
export function GuideView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const current = chapters.find((c) => c.id === params.get("chapitre"));
  const [done, setDone] = useState<string[]>([]);
  const [platform, setPlatform] = useState<Platform>("android");

  useEffect(() => {
    setDone(readDone());
    setPlatform(guessPlatform());
  }, []);

  const open = (id: string | null) => {
    router.push(id ? `${pathname}?chapitre=${id}` : pathname, { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const markDone = (id: string) => {
    const next = Array.from(new Set([...readDone(), id]));
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(next));
    } catch {}
    setDone(next);
  };

  return (
    <>
      <header className="mx-auto flex h-18 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo />
        <Link href="/" className="btn btn-ghost btn-sm">
          Retour à l’app
        </Link>
      </header>
      <main id="contenu" className="mx-auto max-w-5xl px-4 pb-24 pt-4 sm:px-6 sm:pt-8">
        {current ? (
          <Player
            key={current.id + platform}
            chapter={current}
            platform={platform}
            onPlatform={setPlatform}
            onDone={() => markDone(current.id)}
            onMenu={() => open(null)}
            nextChapter={chapters[chapters.indexOf(current) + 1]}
            onNext={(id) => open(id)}
          />
        ) : (
          <Menu done={done} onOpen={open} />
        )}
      </main>
    </>
  );
}

function Menu({ done, onOpen }: { done: string[]; onOpen: (id: string) => void }) {
  return (
    <>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
        <p className="eyebrow text-muted">Le petit guide</p>
        <h1 className="display-lg mt-3">
          Apprendre <em>en essayant</em>
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted">
          D’abord la visite de l’appli, sur tes vrais écrans. Ensuite, des leçons sur un faux téléphone : touche ce qui brille en doré, l’écran suit. Rien n’est enregistré, tu peux te tromper autant que tu veux.
        </p>
      </motion.div>

      <TourCard />

      <h2 className="mt-12 text-3xl">S’entraîner sur un faux téléphone</h2>
      <ol className="mt-5 grid gap-4 sm:grid-cols-2">
        {chapters.map((c, i) => {
          const ok = done.includes(c.id);
          return (
            <motion.li key={c.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.07, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
              <button
                type="button"
                onClick={() => onOpen(c.id)}
                className="card group flex h-full w-full items-start gap-4 p-6 text-left transition-transform duration-500 hover:-translate-y-1"
              >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-paper-2 text-3xl" aria-hidden>
                  {c.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="eyebrow block text-muted">Leçon {i + 1}</span>
                  <span className="mt-1 block font-display text-2xl leading-tight">{c.title}</span>
                  <span className="mt-1 block text-muted">{c.pitch}</span>
                </span>
                {ok && (
                  <span className="chip shrink-0 bg-moss-soft text-moss">
                    <Check size={13} aria-hidden /> Vu
                  </span>
                )}
              </button>
            </motion.li>
          );
        })}
      </ol>

      <InstallCard />
    </>
  );
}

/** La visite guidée sur les vrais écrans de l'app (il faut être connecté). */
function TourCard() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { start } = useTour();
  return (
    <section className="mt-10 flex flex-col gap-5 rounded-[28px] bg-red p-7 text-snow sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div className="flex items-start gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-snow/15">
          <Compass size={26} aria-hidden />
        </span>
        <div>
          <h2 className="text-3xl">La visite de l’appli</h2>
          <p className="mt-1 max-w-md text-snow/85">Une minute sur tes vrais écrans : chaque bouton important s’éclaire, une bulle explique à quoi il sert.</p>
        </div>
      </div>
      {isLoading ? null : isAuthenticated ? (
        <button type="button" className="btn btn-snow h-13 px-6 text-base" onClick={start}>
          Faire la visite <ArrowRight size={18} aria-hidden />
        </button>
      ) : (
        <Link href="/connexion?next=/guide" className="btn btn-snow h-13 px-6 text-base">
          Se connecter d’abord <ArrowRight size={18} aria-hidden />
        </Link>
      )}
    </section>
  );
}

function Player({
  chapter,
  platform,
  onPlatform,
  onDone,
  onMenu,
  nextChapter,
  onNext,
}: {
  chapter: Chapter;
  platform: Platform;
  onPlatform: (p: Platform) => void;
  onDone: () => void;
  onMenu: () => void;
  nextChapter?: Chapter;
  onNext: (id: string) => void;
}) {
  const steps = chapter.steps(platform);
  const [i, setI] = useState(0);
  const finished = i >= steps.length;
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i === steps.length - 1;

  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (finished) doneRef.current();
  }, [finished]);

  const next = () => setI((n) => n + 1);
  const forPlatform = chapter.id === "site";

  return (
    <div className="grid items-start gap-x-12 gap-y-5 lg:grid-cols-[1fr_360px]">
      <div className="lg:col-start-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2">
            <span aria-hidden className="text-2xl">
              {chapter.emoji}
            </span>
            <span className="font-semibold">{chapter.title}</span>
          </p>
          <button type="button" onClick={onMenu} className="btn btn-sm -mr-3 text-ink/70 hover:text-ink">
            <ArrowLeft size={16} aria-hidden /> Les leçons
          </button>
        </div>

        {forPlatform && (
          <div className="mt-3 inline-flex rounded-full bg-paper-2 p-1" role="radiogroup" aria-label="Mon téléphone">
            {(
              [
                ["android", "Android (Samsung…)"],
                ["iphone", "iPhone"],
              ] as const
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={platform === p}
                onClick={() => onPlatform(p)}
                className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${platform === p ? "bg-ink text-snow" : "text-ink/70 hover:text-ink"}`}
              >
                <Smartphone size={15} aria-hidden /> {label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center gap-3">
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {steps.map((_, k) => (
              <span key={k} className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-2">
                <motion.span className="block h-full bg-red" initial={false} animate={{ width: k < i || finished ? "100%" : k === i ? "35%" : "0%" }} transition={{ duration: 0.5 }} />
              </span>
            ))}
          </div>
          <p className="shrink-0 text-sm text-muted" aria-live="polite">
            {finished ? "Terminé" : `Étape ${i + 1} sur ${steps.length}`}
          </p>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {finished ? (
            <motion.div key="bravo" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="mt-4 font-display text-4xl leading-tight sm:text-5xl">
                Bravo <span aria-hidden>🎉</span>
              </p>
              <p className="mt-2 text-xl leading-relaxed">{chapter.bravo(platform)}</p>
            </motion.div>
          ) : (
            <motion.p
              key={i}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: 0.4 }}
              className="mt-4 text-[1.35rem] font-medium leading-snug sm:text-[1.7rem]"
            >
              {step.say}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {finished ? (
          <Phone stepKey="fin">
            <div className="grid flex-1 place-items-center px-6 text-center">
              <div>
                <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 12 }} className="inline-block">
                  <Star className="h-20 w-20 text-gold" />
                </motion.span>
                <p className="mt-4 font-display text-3xl">Bien joué !</p>
              </div>
            </div>
          </Phone>
        ) : (
          <Phone stepKey={`${chapter.id}-${platform}-${i}`} chrome={step.chrome}>
            {step.screen(next)}
          </Phone>
        )}
      </div>

      <div className="lg:col-start-1">
        {finished ? (
          <>
            {forPlatform && platform === "android" && <InstallNow />}
            <div className="mt-2 flex flex-wrap gap-3">
              {nextChapter ? (
                <button type="button" className="btn btn-primary h-13 px-6 text-base" onClick={() => onNext(nextChapter.id)}>
                  Leçon suivante : {nextChapter.title} <ArrowRight size={18} aria-hidden />
                </button>
              ) : (
                <Link href="/" className="btn btn-primary h-13 px-6 text-base">
                  À moi de jouer ! <ArrowRight size={18} aria-hidden />
                </Link>
              )}
              <button type="button" className="btn btn-ghost h-13" onClick={() => setI(0)}>
                <RotateCcw size={16} aria-hidden /> Refaire
              </button>
            </div>
          </>
        ) : (
          <>
            {step.tip && <p className="rounded-2xl bg-gold-soft/60 p-4 text-base leading-relaxed">{step.tip}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {i > 0 && (
                <button type="button" className="btn btn-ghost" onClick={() => setI((n) => n - 1)}>
                  <ArrowLeft size={16} aria-hidden /> Revenir
                </button>
              )}
              <button type="button" className={`btn ${last ? "btn-primary" : "btn-ghost"}`} onClick={next}>
                {last ? "J’ai compris" : "Passer cette étape"} <ArrowRight size={16} aria-hidden />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── Installer pour de vrai ───────────────────────── */

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallPrompt | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPrompt;
  });
}

function useInstall() {
  const [state, setState] = useState<"unknown" | "installed" | "can" | "manual">("unknown");
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    const sync = () => setState(standalone ? "installed" : deferred ? "can" : "manual");
    sync();
    const onPrompt = () => setTimeout(sync, 0);
    const onInstalled = () => setState("installed");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    setState(outcome === "accepted" ? "installed" : "manual");
  };
  return { state, install };
}

/** Sur Android, Chrome sait installer l'app d'un seul bouton. */
function InstallNow() {
  const { state, install } = useInstall();
  if (state === "installed") {
    return (
      <p className="mb-3 flex items-center gap-2 rounded-2xl bg-moss-soft p-4 text-moss">
        <Check size={18} aria-hidden /> Sur ce téléphone, l’app est déjà installée.
      </p>
    );
  }
  if (state !== "can") return null;
  return (
    <button type="button" className="btn btn-ink mb-3 h-13 px-6 text-base" onClick={install}>
      <Download size={18} aria-hidden /> Installer l’app sur ce téléphone
    </button>
  );
}

function InstallCard() {
  const { state, install } = useInstall();
  if (state === "unknown") return null;
  return (
    <section className="mt-12 flex flex-col gap-5 rounded-[28px] bg-ink p-7 text-snow sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div className="flex items-start gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-snow/10">
          <Star className="h-7 w-7 text-gold" />
        </span>
        <div>
          <h2 className="text-3xl">L’app sur ton téléphone</h2>
          <p className="mt-1 max-w-md text-snow/75">
            {state === "installed"
              ? "C’est fait : l’étoile Sous le sapin est sur ton écran d’accueil."
              : "Pour l’ouvrir d’un geste, et pour partager des articles depuis n’importe quel site (Android)."}
          </p>
        </div>
      </div>
      {state === "can" ? (
        <button type="button" className="btn btn-primary h-13 px-6 text-base" onClick={install}>
          <Download size={18} aria-hidden /> Installer
        </button>
      ) : state === "manual" ? (
        <Link href="?chapitre=site" className="btn btn-snow h-13 px-6 text-base">
          Voir comment <ArrowRight size={18} aria-hidden />
        </Link>
      ) : (
        <span className="chip bg-moss-soft text-moss">
          <Check size={13} aria-hidden /> Installée
        </span>
      )}
    </section>
  );
}
