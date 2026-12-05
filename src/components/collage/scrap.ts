// Petits défauts « faits main » pour le collage : chaque photo est découpée
// un peu de travers, collée penchée, tenue par un bout de scotch. Tout est
// tiré d'un hash de l'identifiant, pour que le collage ne bouge pas d'un
// affichage à l'autre (et que l'aperçu ressemble à ce qui sort de l'imprimante).

export type Scrap = {
  /** Inclinaison de la photo, en degrés. */
  tilt: number;
  /** Décalage dans sa case, en % de la case. */
  dx: number;
  dy: number;
  /** Contour découpé aux ciseaux (clip-path). */
  cut: string;
  /** Scotch : couleur, angle, position horizontale (%), ou gommette à la place. */
  tape: { color: TapeColor; angle: number; left: number } | null;
  sticker: { kind: StickerKind; corner: "tl" | "tr" | "bl" | "br"; color: InkColor } | null;
  /** Couleur du feutre pour la légende. */
  ink: InkColor;
};

export type TapeColor = "red" | "green" | "gold" | "blue" | "pink";
export type InkColor = "red" | "green" | "blue";
export type StickerKind = "star" | "heart" | "dot";

const TAPES: TapeColor[] = ["red", "green", "gold", "blue", "pink"];
const INKS: InkColor[] = ["red", "green", "blue"];
const STICKERS: StickerKind[] = ["star", "heart", "dot"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Générateur pseudo-aléatoire (mulberry32), graine = hash de l'id. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Un contour de découpe : coins un peu rognés, bords pas tout à fait droits. */
function scissorCut(rnd: () => number): string {
  const j = (max: number) => round(rnd() * max);
  const pts: string[] = [];
  // Haut, de gauche à droite.
  pts.push(`${j(3.5)}% ${j(3.5)}%`);
  for (const x of [30 + rnd() * 15, 60 + rnd() * 15]) pts.push(`${round(x)}% ${j(1.8)}%`);
  pts.push(`${round(100 - j(3.5))}% ${j(3.5)}%`);
  // Droite, de haut en bas.
  pts.push(`${round(100 - j(1.8))}% ${round(35 + rnd() * 30)}%`);
  pts.push(`${round(100 - j(3.5))}% ${round(100 - j(3.5))}%`);
  // Bas, de droite à gauche.
  for (const x of [60 + rnd() * 15, 25 + rnd() * 15]) pts.push(`${round(x)}% ${round(100 - j(1.8))}%`);
  pts.push(`${j(3.5)}% ${round(100 - j(3.5))}%`);
  // Gauche, de bas en haut.
  pts.push(`${j(1.8)}% ${round(35 + rnd() * 30)}%`);
  return `polygon(${pts.join(", ")})`;
}

export function scrapLook(id: string, index: number): Scrap {
  const rnd = random(hash(id));
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];
  // Alterne le sens d'une photo à l'autre pour éviter que tout penche pareil.
  const side = index % 2 === 0 ? 1 : -1;
  const tilt = round(side * (1.2 + rnd() * 3.3));
  const dx = round((rnd() - 0.5) * 4);
  const dy = round((rnd() - 0.5) * 4);
  const cut = scissorCut(rnd);
  const useSticker = rnd() < 0.3;
  const tape = useSticker ? null : { color: TAPES[(index + Math.floor(rnd() * 2)) % TAPES.length], angle: round((rnd() - 0.5) * 14), left: round(30 + rnd() * 40) };
  const stickerKind = pick(STICKERS);
  const sticker =
    useSticker || rnd() < 0.25
      ? { kind: stickerKind, corner: useSticker ? (rnd() < 0.5 ? "tl" : "tr") : pick(["bl", "br"] as const), color: pick(INKS) }
      : null;
  return { tilt, dx, dy, cut, tape, sticker: sticker as Scrap["sticker"], ink: INKS[index % INKS.length] };
}

/** Décorations dessinées dans les marges de chaque feuille, elles aussi stables. */
export type Doodle = { kind: "star" | "snow" | "heart" | "tree"; x: number; y: number; size: number; rot: number; color: InkColor | "gold" };

export function sheetDoodles(seed: string, first: boolean): Doodle[] {
  const rnd = random(hash(`doodle:${seed}`));
  const kinds: Doodle["kind"][] = ["star", "snow", "heart", "tree"];
  const colors: Doodle["color"][] = ["red", "green", "gold", "blue"];
  // Dans la marge du cahier et aux coins, là où il n'y a pas de photo.
  const margin = [
    [3.3, 30],
    [3.3, 55],
    [3.3, 80],
  ];
  const spots = first
    ? [[10, 4.5], [91, 4.5], ...margin, [94, 96.5]]
    : [[93, 3], ...margin, [94, 96.5], [3.3, 6]];
  return spots.map(([x, y], i) => ({
    kind: kinds[(i + Math.floor(rnd() * 4)) % 4],
    x: round(x + (rnd() - 0.5) * 3),
    y: round(y + (rnd() - 0.5) * 1.5),
    size: round(x < 6 ? 4 + rnd() * 1.5 : 5 + rnd() * 2.5),
    rot: round((rnd() - 0.5) * 40),
    color: colors[(i + Math.floor(rnd() * 4)) % 4],
  }));
}
