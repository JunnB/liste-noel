"use client";

import { ArrowRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";

const HIDE_KEY = "guide:masque";

/** Sur l'accueil : une invitation au petit guide, qu'on peut fermer. */
export function GuideBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      const done: string[] = JSON.parse(localStorage.getItem("guide:fait") ?? "[]");
      setShow(!localStorage.getItem(HIDE_KEY) && done.length < 4);
    } catch {
      setShow(true);
    }
  }, []);

  const hide = () => {
    try {
      localStorage.setItem(HIDE_KEY, "1");
    } catch {}
    setShow(false);
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.aside
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginTop: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="relative mt-8 overflow-hidden rounded-[24px] bg-gold-soft"
          aria-label="Le petit guide"
        >
          <Link href="/guide" className="flex items-center gap-4 p-5 pr-14 sm:p-6 sm:pr-16">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink text-2xl" aria-hidden>
              👆
            </span>
            <span className="min-w-0">
              <span className="block font-display text-2xl leading-tight">Première fois ici ?</span>
              <span className="block text-ink/75">
                Le petit guide t’apprend tout en essayant : écrire ta liste, ajouter un article vu sur un site, offrir un cadeau.
              </span>
              <span className="mt-2 inline-flex items-center gap-1 font-semibold">
                Ouvrir le guide <ArrowRight size={16} aria-hidden />
              </span>
            </span>
          </Link>
          <button type="button" onClick={hide} className="btn btn-icon btn-sm absolute right-2 top-2 text-ink/60 hover:text-ink" aria-label="Masquer le guide">
            <X size={18} />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
