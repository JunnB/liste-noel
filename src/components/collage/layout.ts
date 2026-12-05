// Le moins de feuilles possible, sans que les jouets deviennent minuscules :
// au plus 12 par page A4 (3 × 4), et des cases plus grandes s'il y en a peu.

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

/** Découpe en pages ; la première garde un peu de place pour le titre. */
export function paginate<T>(items: T[]): { grid: Grid; items: T[] }[] {
  if (items.length === 0) return [];
  const pages: { grid: Grid; items: T[] }[] = [];
  const count = Math.ceil(items.length / PER_PAGE);
  // Répartition égale : 13 jouets → 7 + 6 plutôt que 12 + 1.
  const size = Math.ceil(items.length / count);
  for (let i = 0; i < items.length; i += size) {
    const chunk = items.slice(i, i + size);
    pages.push({ grid: GRIDS.find((g) => g.cols * g.rows >= chunk.length) ?? GRIDS[GRIDS.length - 1], items: chunk });
  }
  return pages;
}
