// Le moins de feuilles possible, sans que les jouets deviennent minuscules :
// au plus 12 jouets par page A4 (3 × 4), et des cases plus grandes s'il y en a peu.
// Un favori prend deux cases quand la feuille a la place, sans jamais ajouter de feuille.

export type Grid = { cols: number; rows: number };

const GRIDS: Grid[] = [
  { cols: 1, rows: 1 },
  { cols: 1, rows: 2 },
  { cols: 2, rows: 2 },
  { cols: 2, rows: 3 },
  { cols: 3, rows: 3 },
  { cols: 3, rows: 4 },
];

export const PER_PAGE = 12;

/** Découpe en pages ; `big` dit quels jouets aimeraient deux cases. */
export function paginate<T>(items: T[], big: (item: T) => boolean = () => false): { grid: Grid; items: T[] }[] {
  if (items.length === 0) return [];
  const pages: { grid: Grid; items: T[] }[] = [];
  const count = Math.ceil(items.length / PER_PAGE);
  // Répartition égale : 13 jouets → 7 + 6 plutôt que 12 + 1.
  const size = Math.ceil(items.length / count);
  for (let i = 0; i < items.length; i += size) {
    const chunk = items.slice(i, i + size);
    const cells = Math.min(PER_PAGE, chunk.length + chunk.filter(big).length);
    pages.push({ grid: GRIDS.find((g) => g.cols * g.rows >= cells) ?? GRIDS[GRIDS.length - 1], items: chunk });
  }
  return pages;
}
