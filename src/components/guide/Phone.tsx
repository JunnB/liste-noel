"use client";

import { Pointer } from "lucide-react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState } from "react";

/**
 * Le faux téléphone du guide : on y touche pour de faux, rien n'est enregistré.
 * Le bouton à toucher brille ; toucher à côté le fait sautiller pour le montrer.
 */

const NudgeContext = createContext(0);

export function Phone({ children, stepKey, chrome = "app" }: { children: React.ReactNode; stepKey: string; chrome?: "app" | "none" }) {
  const [nudge, setNudge] = useState(0);
  return (
    <NudgeContext.Provider value={nudge}>
      <div
        className="relative mx-auto w-full max-w-[340px] rounded-[44px] bg-ink p-2.5 shadow-[0_30px_60px_-30px_rgba(15,42,32,0.7)]"
        onClick={() => setNudge((n) => n + 1)}
      >
        <div className="relative h-[480px] overflow-hidden sm:h-[560px] rounded-[36px] bg-paper text-ink">
          {chrome === "app" && <StatusBar />}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={stepKey}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 flex flex-col pt-7"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </NudgeContext.Provider>
  );
}

function StatusBar() {
  return (
    <div className="absolute inset-x-0 top-0 z-30 flex h-7 items-center justify-between px-6 font-mono text-[0.65rem] font-semibold" aria-hidden>
      <span>9:41</span>
      <span className="h-4 w-20 rounded-full bg-ink" />
      <span>100 %</span>
    </div>
  );
}

/**
 * Ce qu'il faut toucher. `ready={false}` : pas encore (le texte s'écrit).
 * `hand` : où placer la main qui montre.
 */
export function Tap({
  children,
  onTap,
  ready = true,
  label,
  className = "",
  round = false,
  hand = "bottom-right",
}: {
  children: React.ReactNode;
  onTap: () => void;
  ready?: boolean;
  label?: string;
  className?: string;
  round?: boolean;
  hand?: "bottom-right" | "bottom-left" | "top-left" | "none";
}) {
  const nudge = useContext(NudgeContext);
  const controls = useAnimationControls();
  const first = useRef(nudge);

  useEffect(() => {
    if (nudge === first.current || !ready) return;
    void controls.start({ scale: [1, 1.12, 0.96, 1.06, 1], transition: { duration: 0.6 } });
  }, [nudge, ready, controls]);

  return (
    <motion.button
      type="button"
      animate={controls}
      aria-label={label}
      disabled={!ready}
      data-guide-tap={ready ? "" : undefined}
      onClick={(e) => {
        e.stopPropagation();
        if (ready) onTap();
      }}
      className={`relative block text-left disabled:cursor-default ${className}`}
    >
      {children}
      {ready && (
        <>
          <motion.span
            aria-hidden
            className={`pointer-events-none absolute -inset-1.5 border-[3px] border-gold ${round ? "rounded-full" : "rounded-[18px]"}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.9, 0.35, 0.9], scale: [1, 1.04, 1] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          />
          {hand !== "none" && (
            <motion.span
              aria-hidden
              className={`pointer-events-none absolute z-20 text-ink drop-shadow-[0_2px_0_var(--color-snow)] ${
                hand === "bottom-right" ? "-bottom-6 -right-3" : hand === "bottom-left" ? "-bottom-6 -left-3" : "-left-4 -top-6 rotate-180"
              }`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: [0, -6, 0] }}
              transition={{ y: { duration: 1.1, repeat: Infinity, ease: "easeInOut" }, opacity: { duration: 0.3, delay: 0.4 } }}
            >
              <Pointer size={30} fill="var(--color-snow)" strokeWidth={1.6} />
            </motion.span>
          )}
        </>
      )}
    </motion.button>
  );
}

/** Du texte qui s'écrit tout seul, comme si on tapait au clavier. */
export function Typing({ text, onDone, delay = 400, speed = 45 }: { text: string; onDone?: () => void; delay?: number; speed?: number }) {
  const [n, setN] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let i = 0;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      i += 1;
      setN(i);
      if (i < text.length) t = setTimeout(tick, speed);
      else done.current?.();
    };
    t = setTimeout(tick, delay);
    return () => clearTimeout(t);
  }, [text, delay, speed]);
  return (
    <>
      {text.slice(0, n)}
      {n < text.length && <span className="ml-px inline-block h-[1em] w-px translate-y-[2px] animate-pulse bg-ink" aria-hidden />}
    </>
  );
}

/** En-tête de l'app, en miniature. */
export function MiniTop({ tone = "ink", hotte }: { tone?: "ink" | "snow"; hotte?: React.ReactNode }) {
  const snow = tone === "snow";
  return (
    <div className={`flex items-center justify-between px-4 py-2.5 ${snow ? "text-snow" : "text-ink"}`}>
      <span className="font-display text-[0.95rem] leading-none">
        <span className="text-gold">✦</span> Sous le <em>sapin</em>
      </span>
      <span className="flex items-center gap-1.5">
        {hotte ?? <MiniHotte snow={snow} />}
        <span className="grid h-6 w-6 place-items-center rounded-full bg-gold-soft text-[0.6rem] font-bold text-ink">M</span>
      </span>
    </div>
  );
}

export function MiniHotte({ snow = false }: { snow?: boolean }) {
  return <span className={`rounded-full px-2 py-1 text-[0.65rem] font-semibold ${snow ? "text-snow/80" : "text-ink/70"}`}>🎁 Ma hotte</span>;
}

/** Fenêtre qui monte du bas, comme les « feuilles » de l'app. */
export function MiniSheet({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-end bg-ink/45">
      <motion.div
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
        className="rounded-t-[26px] bg-card p-4 pb-6"
      >
        <div className="mx-auto mb-3 h-1 w-8 rounded-full bg-ink/15" aria-hidden />
        <p className="font-display text-xl leading-none">{title}</p>
        {description && <p className="mt-1.5 text-[0.7rem] leading-snug text-muted">{description}</p>}
        <div className="mt-4 grid gap-3">{children}</div>
      </motion.div>
    </div>
  );
}

export function MiniField({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="grid gap-1">
      <span className="text-[0.68rem] font-semibold text-ink-2">
        {label} {hint && <span className="font-normal text-muted">{hint}</span>}
      </span>
      <div className="min-h-9 rounded-[10px] border-[1.5px] border-[var(--line)] bg-snow px-2.5 py-2 text-[0.78rem] leading-tight">{children}</div>
    </div>
  );
}

export function MiniButton({ children, tone = "primary", className = "" }: { children: React.ReactNode; tone?: "primary" | "ink" | "ghost"; className?: string }) {
  const toneCls =
    tone === "primary" ? "bg-red text-snow" : tone === "ink" ? "bg-ink text-snow" : "bg-transparent text-ink shadow-[0_0_0_1.5px_var(--line-strong)_inset]";
  return (
    <span className={`flex min-h-9 items-center justify-center gap-1.5 rounded-full px-3 text-[0.75rem] font-semibold ${toneCls} ${className}`}>{children}</span>
  );
}

/** Le haut d'une page de Noël, vue d'un invité : titre, gros boutons Offrir / Ma liste, onglets. */
export function MiniEventHeader({ tab, offrirTap }: { tab: "ma-liste" | "offrir"; offrirTap?: React.ReactNode }) {
  const big = (active: boolean) =>
    `flex min-h-9 items-center justify-center rounded-full px-3 text-[0.75rem] font-semibold ${active ? "bg-red text-snow" : "bg-snow text-ink"}`;
  return (
    <>
      <div className="bg-ink pb-4 text-snow">
        <MiniTop tone="snow" />
        <div className="px-4 pt-2">
          <p className="font-mono text-[0.55rem] uppercase tracking-[0.16em] text-gold-soft">✦ jeudi 24 décembre</p>
          <div className="mt-1 flex items-end justify-between">
            <p className="font-display text-[1.7rem] leading-none">Noël 2026</p>
            <p className="font-display text-xl italic text-gold-soft">J-19</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {offrirTap ?? <span className={big(tab === "offrir")}>🎁 Offrir · 3</span>}
            <span className={big(tab === "ma-liste")}>Ma liste</span>
          </div>
        </div>
      </div>
      <div className="flex gap-1 border-b border-[var(--line)] px-3 py-1.5">
        <span className={`rounded-full px-3 py-1.5 text-[0.72rem] font-semibold ${tab === "ma-liste" ? "bg-red text-snow" : "bg-card text-ink shadow-[0_0_0_1px_var(--line)]"}`}>Ma liste</span>
        <span className={`rounded-full px-3 py-1.5 text-[0.72rem] font-semibold ${tab === "offrir" ? "bg-red text-snow" : "bg-card text-ink shadow-[0_0_0_1px_var(--line)]"}`}>Offrir · 3</span>
      </div>
    </>
  );
}

/** Ligne d'une envie dans « Ma liste ». */
export function MiniWish({ n, title, price, site, heart }: { n: number; title: string; price?: string; site?: string; heart?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-[16px] bg-card p-3 shadow-[0_0_0_1px_var(--line)]">
      <span className="mt-0.5 font-mono text-[0.6rem] text-muted">{String(n).padStart(2, "0")}</span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[0.95rem] leading-tight">{title}</p>
        <p className="mt-0.5 flex gap-2 text-[0.65rem] text-muted">
          {price && <span className="font-mono">{price}</span>}
          {site && <span className="text-ink underline underline-offset-2">{site} ↗</span>}
        </p>
      </div>
      {heart ?? <span className="text-ink/30">♡</span>}
      <span className="text-[0.75rem] text-ink/40">✎</span>
    </div>
  );
}
