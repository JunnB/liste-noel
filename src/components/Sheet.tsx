"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

/**
 * Feuille modale basée sur <dialog> : focus piégé, Échap, retour du focus,
 * le tout géré nativement. En bas d'écran sur mobile, centrée sur grand écran.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  tone = "card",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  tone?: "card" | "ink";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`sheet ${tone === "ink" ? "!bg-ink !text-snow" : ""}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        // Clic sur le fond : fermer.
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8">
          <div className="mx-auto -mt-2 mb-5 h-1.5 w-10 rounded-full bg-current opacity-15 sm:hidden" aria-hidden />
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="text-3xl leading-none sm:text-[2.1rem]">
                {title}
              </h2>
              {description && <div className="mt-2 text-sm opacity-75">{description}</div>}
            </div>
            <button type="button" onClick={onClose} className="btn btn-icon btn-sm -mr-2 -mt-1 shrink-0 opacity-70 hover:opacity-100" aria-label="Fermer">
              <X size={20} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
