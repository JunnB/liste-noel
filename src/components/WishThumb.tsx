"use client";

import { Gift } from "lucide-react";
import { useState } from "react";

/** Vignette de l'aperçu du lien. Si l'image ne se charge pas, un petit paquet à la place. */
export function WishThumb({ src, size = 64, className = "" }: { src?: string; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size };
  if (!src || broken) {
    return (
      <span aria-hidden style={style} className={`grid shrink-0 place-items-center rounded-2xl bg-paper-2 text-ink/25 ${className}`}>
        <Gift size={Math.round(size / 2.8)} />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      style={style}
      className={`shrink-0 rounded-2xl bg-white object-contain shadow-[0_0_0_1px_var(--line)] ${className}`}
    />
  );
}
