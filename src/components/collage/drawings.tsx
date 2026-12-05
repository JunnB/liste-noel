import type { Doodle, StickerKind } from "./scrap";

// Dessins au feutre (contour seulement) et gommettes (pleines, bord blanc).

const DOODLES: Record<Doodle["kind"], string> = {
  star: "M12 2.5l2.7 6 6.5.6-4.9 4.3 1.5 6.4L12 16.5l-5.8 3.3 1.5-6.4-4.9-4.3 6.5-.6z",
  snow: "M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5",
  heart: "M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.3 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z",
  tree: "M12 2.5l-5 7h3l-4.5 6.5h13L14 9.5h3zM12 16v5",
};

export function DoodleSvg({ kind }: { kind: Doodle["kind"] }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={DOODLES[kind]} />
    </svg>
  );
}

export function StickerSvg({ kind }: { kind: StickerKind }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      {kind === "star" && (
        <path d="M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 6.9L12 17.2l-6.2 3.5 1.4-6.9L2 9l7-.8z" fill="currentColor" stroke="#fff" strokeWidth={1.3} strokeLinejoin="round" />
      )}
      {kind === "heart" && <path d="M12 21s-8.5-5-8.5-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.8C20.5 16 12 21 12 21z" fill="currentColor" stroke="#fff" strokeWidth={1.3} />}
      {kind === "dot" && (
        <>
          <circle cx="12" cy="12" r="9.5" fill="currentColor" stroke="#fff" strokeWidth={1.3} />
          <ellipse cx="9" cy="8.5" rx="3" ry="1.8" fill="#fff" opacity={0.45} transform="rotate(-30 9 8.5)" />
        </>
      )}
    </svg>
  );
}

/** Trait ondulé sous le titre. */
export function Squiggle() {
  return (
    <svg viewBox="0 0 104 12" preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
      <path d="M2 8Q12 2 22 8T42 8T62 8T82 8T102 8" />
    </svg>
  );
}
