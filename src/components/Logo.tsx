import Link from "next/link";

export function Star({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M12 1.5c.4 0 .7.3.8.7l1.4 5.9 5.9 1.4c.4.1.7.4.7.8s-.3.7-.7.8l-5.9 1.4-1.4 5.9c-.1.4-.4.7-.8.7s-.7-.3-.8-.7L9.8 12.5 3.9 11.1c-.4-.1-.7-.4-.7-.8s.3-.7.7-.8l5.9-1.4 1.4-5.9c.1-.4.4-.7.8-.7Z" />
    </svg>
  );
}

/** compact : sur petit écran, ne garde que l’étoile (le nom reste lu par les lecteurs d’écran). */
export function Logo({ tone = "ink", href = "/", compact = false }: { tone?: "ink" | "snow"; href?: string; compact?: boolean }) {
  return (
    <Link
      href={href}
      className={`group inline-flex shrink-0 items-center gap-2 ${tone === "snow" ? "text-snow" : "text-ink"}`}
      aria-label="Sous le sapin, accueil"
    >
      <Star className="h-5 w-5 text-gold transition-transform duration-700 ease-[var(--ease-spring)] group-hover:rotate-[72deg]" />
      <span className={`whitespace-nowrap font-display text-[1.35rem] leading-none tracking-tight ${compact ? "max-[539px]:sr-only" : ""}`}>
        Sous le <em className="font-normal">sapin</em>
      </span>
    </Link>
  );
}
