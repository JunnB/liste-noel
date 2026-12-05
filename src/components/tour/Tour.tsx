"use client";

import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * La visite guidée sur les vrais écrans : on assombrit la page, on éclaire
 * un bouton, une bulle explique. Les éléments visés portent `data-tour="…"`.
 * Elle suit d'une page à l'autre (accueil → un Noël → Offrir).
 */

type Page = "home" | "event" | "any";

type TourStep = {
  page: Page;
  /** Valeur de `data-tour` à éclairer ; sans cible, bulle au centre. */
  target?: string;
  /** Sur la page d'un Noël, l'onglet attendu. */
  vue?: "ma-liste" | "offrir";
  title: string;
  text: string;
  /** Toucher l'élément éclairé fait avancer (et le bouton Suivant le touche). */
  click?: boolean;
  /** Si la cible manque : ce texte, puis fin de la visite. Sinon on passe l'étape. */
  fallback?: string;
};

const steps: TourStep[] = [
  {
    page: "home",
    title: "Bienvenue !",
    text: "Une petite visite d’une minute pour découvrir l’appli, sur tes vrais écrans. Touche « Suivant » pour avancer, la croix pour arrêter.",
  },
  {
    page: "home",
    target: "event-card",
    title: "Tes Noëls",
    text: "Chaque Noël de la famille a sa grande carte. Touche-la pour l’ouvrir.",
    click: true,
    fallback: "Tu n’as pas encore de Noël. Entre le code reçu de la famille avec « J’ai un code », puis relance la visite depuis le petit guide.",
  },
  {
    page: "event",
    vue: "ma-liste",
    target: "tab-ma-liste",
    title: "Ma liste",
    text: "Ici, ce que tu aimerais recevoir. Rassure-toi : tu ne verras jamais ce qui est réservé, la surprise reste entière.",
  },
  {
    page: "event",
    vue: "ma-liste",
    target: "add-wish",
    title: "Ajouter une envie",
    text: "Ce bouton sert à écrire une envie : un nom, et si tu veux un lien, un prix, une précision (taille, couleur…).",
  },
  {
    page: "event",
    vue: "ma-liste",
    target: "bulk-links",
    title: "Plusieurs liens d’un coup",
    text: "Tu as copié les liens de plusieurs articles sur un site ? Colle-les tous ici en une fois.",
  },
  {
    page: "event",
    vue: "ma-liste",
    target: "tab-offrir",
    title: "Offrir",
    text: "Les listes des autres sont dans « Offrir ». Touche-le.",
    click: true,
  },
  {
    page: "event",
    vue: "offrir",
    target: "people",
    title: "À qui faire plaisir ?",
    text: "Touche une personne pour voir sa liste. Le cercle doré autour d’elle montre combien de ses envies sont déjà prises.",
  },
  {
    page: "event",
    vue: "offrir",
    target: "claim",
    title: "Réserver un cadeau",
    text: "« Je l’offre » si tu l’achètes toi-même, « À plusieurs » pour se cotiser. Les autres voient que c’est pris, pas de doublon. La personne, elle, ne voit rien.",
  },
  {
    page: "event",
    target: "invite",
    title: "Inviter",
    text: "Ce bouton sert à faire venir quelqu’un de la famille : un lien à envoyer par WhatsApp ou par message.",
  },
  {
    page: "any",
    target: "nav-hotte",
    title: "Ma hotte",
    text: "Tout ce que tu offres est rangé ici : ce qu’il reste à acheter, ton budget, et qui te doit quoi pour les cadeaux communs.",
  },
  {
    page: "any",
    target: "nav-guide",
    title: "Le petit guide",
    text: "Pour ajouter un article vu sur un site avec le bouton « Partager » du téléphone, le petit guide te le montre pas à pas. Il est toujours ici.",
  },
];

const KEY = "visite";

type State = { index: number; eventHref?: string; message?: string };

const TourContext = createContext<{ start: () => void }>({ start: () => {} });

export function useTour() {
  return useContext(TourContext);
}

function save(s: State | null) {
  try {
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s));
    else sessionStorage.removeItem(KEY);
  } catch {}
}

export function TourProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const router = useRouter();

  // Une visite en cours survit à un rechargement de la page.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) setState(JSON.parse(raw));
    } catch {}
  }, []);

  const update = useCallback((s: State | null) => {
    save(s);
    setState(s);
  }, []);

  const start = useCallback(() => {
    update({ index: 0 });
    router.push("/");
  }, [router, update]);

  return (
    <TourContext.Provider value={{ start }}>
      {children}
      {state && <Overlay state={state} onChange={update} />}
    </TourContext.Provider>
  );
}

type Rect = { top: number; left: number; width: number; height: number };

function Overlay({ state, onChange }: { state: State; onChange: (s: State | null) => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const step = state.message ? undefined : steps[state.index];
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [mounted, setMounted] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => setMounted(true), []);

  const go = useCallback(
    (index: number, extra?: Partial<State>) => {
      const s = stateRef.current;
      if (index >= steps.length) onChange(null);
      else onChange({ ...s, ...extra, index: Math.max(0, index), message: undefined });
    },
    [onChange],
  );

  // Être sur la bonne page, puis trouver l'élément à éclairer.
  useEffect(() => {
    setEl(null);
    setRect(null);
    if (!step) return;
    const onEvent = pathname.startsWith("/noel/") && !pathname.includes("/collage");
    if (step.page === "home" && pathname !== "/") {
      router.push("/");
      return;
    }
    if (step.page === "event") {
      const href = state.eventHref ?? (onEvent ? pathname : undefined);
      if (!href) {
        go(1);
        return;
      }
      if (!onEvent || pathname !== href) {
        router.push(step.vue === "offrir" ? `${href}?vue=offrir` : href);
        return;
      }
      if (step.vue) {
        const current = new URLSearchParams(window.location.search).get("vue") === "offrir" ? "offrir" : "ma-liste";
        if (current !== step.vue) {
          router.replace(step.vue === "offrir" ? `${href}?vue=offrir` : href, { scroll: false });
        }
      }
    }
    if (!step.target) return;

    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      const found = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${step.target}"]`)).find((n) => n.offsetParent !== null || n.getClientRects().length > 0);
      if (found) {
        clearInterval(timer);
        found.scrollIntoView({ block: "center", behavior: "smooth" });
        setEl(found);
      } else if (tries > 40) {
        clearInterval(timer);
        if (step.fallback) onChange({ ...stateRef.current, message: step.fallback });
        else go(stateRef.current.index + 1);
      }
    }, 100);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.index, state.message, pathname]);

  // Suivre l'élément quand la page défile ou change de taille.
  useLayoutEffect(() => {
    if (!el) return;
    let raf = 0;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setRect((prev) =>
        prev && Math.abs(prev.top - r.top) < 0.5 && Math.abs(prev.left - r.left) < 0.5 && prev.width === r.width && prev.height === r.height
          ? prev
          : { top: r.top, left: r.left, width: r.width, height: r.height },
      );
      raf = requestAnimationFrame(measure);
    };
    measure();
    return () => cancelAnimationFrame(raf);
  }, [el]);

  // Toucher l'élément éclairé fait avancer, quand c'est prévu.
  useEffect(() => {
    if (!el || !step?.click) return;
    const onClick = () => {
      const href = step.target === "event-card" ? el.getAttribute("href") ?? undefined : undefined;
      go(stateRef.current.index + 1, href ? { eventHref: href } : undefined);
    };
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, [el, step, go]);

  // Échap : arrêter.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onChange(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onChange]);

  if (!mounted) return null;

  const waiting = step?.target && !rect;
  const pad = 8;
  const hole = rect && { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
  const last = state.index === steps.length - 1;

  const next = () => {
    if (step?.click && el) el.click();
    else go(state.index + 1);
  };

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[60] [&>*]:pointer-events-auto" aria-live="polite">
      {/* L'ombre, percée autour de l'élément. Les quatre bandes bloquent le reste de la page. */}
      {hole ? (
        <>
          <div className="fixed inset-x-0 top-0 bg-ink/60" style={{ height: Math.max(0, hole.top) }} onClick={(e) => e.stopPropagation()} />
          <div className="fixed inset-x-0 bottom-0 bg-ink/60" style={{ top: hole.top + hole.height }} />
          <div className="fixed left-0 bg-ink/60" style={{ top: hole.top, height: hole.height, width: Math.max(0, hole.left) }} />
          <div className="fixed right-0 bg-ink/60" style={{ top: hole.top, height: hole.height, left: hole.left + hole.width }} />
          {/* Sans clic prévu, l'élément éclairé reste intouchable. */}
          {!step?.click && <div className="fixed" style={hole} />}
          <motion.div
            className="fixed rounded-[22px] border-[3px] border-gold"
            style={{ pointerEvents: "none" }}
            initial={false}
            animate={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height, opacity: [1, 0.5, 1] }}
            transition={{ top: { type: "spring", stiffness: 300, damping: 32 }, left: { type: "spring", stiffness: 300, damping: 32 }, width: { duration: 0.3 }, height: { duration: 0.3 }, opacity: { duration: 1.4, repeat: Infinity } }}
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-ink/60" />
      )}

      {!waiting && (
        <Bubble
          key={state.message ? "msg" : state.index}
          rect={hole ?? null}
          title={state.message ? "Pas encore de Noël" : step!.title}
          text={state.message ?? step!.text}
          count={state.message ? undefined : `${state.index + 1} / ${steps.length}`}
          onClose={() => onChange(null)}
          onPrev={state.index > 0 && !state.message ? () => go(state.index - 1) : undefined}
          onNext={state.message ? () => onChange(null) : next}
          nextLabel={state.message ? "Compris" : last ? "Terminer" : step?.click ? "Ouvrir" : "Suivant"}
        />
      )}
    </div>,
    document.body,
  );
}

function Bubble({
  rect,
  title,
  text,
  count,
  onClose,
  onPrev,
  onNext,
  nextLabel,
}: {
  rect: Rect | null;
  title: string;
  text: string;
  count?: string;
  onClose: () => void;
  onPrev?: () => void;
  onNext: () => void;
  nextLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(220);
  useLayoutEffect(() => {
    if (ref.current) setH(ref.current.offsetHeight);
  }, [text]);

  const vw = typeof window === "undefined" ? 400 : window.innerWidth;
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;
  const width = Math.min(380, vw - 24);
  let style: React.CSSProperties;
  if (!rect) {
    style = { left: (vw - width) / 2, top: Math.max(12, (vh - h) / 2), width };
  } else {
    const below = rect.top + rect.height + 14;
    const above = rect.top - h - 14;
    const top = below + h <= vh - 12 ? below : above >= 12 ? above : Math.max(12, vh - h - 12);
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - width / 2), vw - width - 12);
    style = { left, top, width };
  }

  return (
    <AnimatePresence>
      <motion.div
        ref={ref}
        role="dialog"
        aria-label={title}
        initial={{ opacity: 0, y: 10, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="fixed rounded-[24px] bg-card p-5 text-ink shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)]"
        style={style}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            {count && <p className="eyebrow text-muted">Visite · {count}</p>}
            <p className="mt-1 font-display text-2xl leading-tight">{title}</p>
          </div>
          <button type="button" onClick={onClose} className="btn btn-icon btn-sm -mr-2 -mt-1 shrink-0 text-ink/60 hover:text-ink" aria-label="Arrêter la visite">
            <X size={20} />
          </button>
        </div>
        <p className="mt-2 text-[1.05rem] leading-relaxed">{text}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          {onPrev ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onPrev}>
              <ArrowLeft size={15} aria-hidden /> Précédent
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="btn btn-primary" onClick={onNext} autoFocus>
            {nextLabel} {nextLabel !== "Terminer" && nextLabel !== "Compris" && <ArrowRight size={16} aria-hidden />}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
