// Détourage « aux ciseaux » : on enlève le fond uni des photos de magasin
// (blanc ou gris clair, presque toujours), puis on découpe autour du jouet
// avec des coups de ciseaux droits et un peu maladroits, comme un enfant.
// Une photo prise au téléphone (fond pas uni) est découpée en rectangle
// pas tout à fait droit.

export type Pt = [number, number];
type Pixels = { data: Uint8ClampedArray; width: number; height: number };

const TOLERANCE = 40;

const dist = (d: Uint8ClampedArray, i: number, c: number[]) =>
  Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]);

/** Couleur du fond si les bords de l'image sont unis, sinon null. "transparent" pour un PNG détouré. */
export function findBackground({ data, width: w, height: h }: Pixels): number[] | "transparent" | null {
  const border: number[] = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) border.push(y * w, y * w + w - 1);
  const clear = border.filter((p) => data[p * 4 + 3] < 20).length;
  if (clear / border.length > 0.6) return "transparent";
  const channel = (k: number) => {
    const v = border.map((p) => data[p * 4 + k]).sort((a, b) => a - b);
    return v[v.length >> 1];
  };
  const bg = [channel(0), channel(1), channel(2)];
  const near = border.filter((p) => dist(data, p * 4, bg) < TOLERANCE).length;
  return near / border.length > 0.7 ? bg : null;
}

/** 1 = jouet, 0 = fond (relié aux bords). */
export function foregroundMask(px: Pixels, bg: number[] | "transparent"): Uint8Array {
  const { data, width: w, height: h } = px;
  const isBg = (p: number) => (bg === "transparent" ? data[p * 4 + 3] < 40 : data[p * 4 + 3] < 40 || dist(data, p * 4, bg) < TOLERANCE);
  const mask = new Uint8Array(w * h).fill(1);
  const stack: number[] = [];
  const seed = (p: number) => {
    if (mask[p] && isBg(p)) {
      mask[p] = 0;
      stack.push(p);
    }
  };
  for (let x = 0; x < w; x++) (seed(x), seed((h - 1) * w + x));
  for (let y = 0; y < h; y++) (seed(y * w), seed(y * w + w - 1));
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w;
    if (x > 0) seed(p - 1);
    if (x < w - 1) seed(p + 1);
    if (p >= w) seed(p - w);
    if (p < w * (h - 1)) seed(p + w);
  }
  return mask;
}

/** Grossit le masque de r pixels : les ciseaux passent un peu à côté du jouet, jamais dedans. */
export function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  let cur = mask;
  for (let k = 0; k < r; k++) {
    const next = cur.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (cur[p]) continue;
        if ((x > 0 && cur[p - 1]) || (x < w - 1 && cur[p + 1]) || (y > 0 && cur[p - w]) || (y < h - 1 && cur[p + w])) next[p] = 1;
      }
    cur = next;
  }
  return cur;
}

// Voisins dans le sens des aiguilles d'une montre (y vers le bas) : E, SE, S, SO, O, NO, N, NE.
const DIRS: Pt[] = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

/** Contour extérieur d'une tache (suivi de Moore), en partant de son pixel le plus haut à gauche. */
function trace(mask: Uint8Array, w: number, h: number, start: number): Pt[] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  const sx = start % w;
  const sy = (start / w) | 0;
  const out: Pt[] = [[sx, sy]];
  let cx = sx;
  let cy = sy;
  let back = 4; // on « arrive » par l'ouest
  const limit = w * h * 4;
  for (let n = 0; n < limit; n++) {
    let found = -1;
    for (let i = 1; i <= 8; i++) {
      const d = (back + i) % 8;
      if (at(cx + DIRS[d][0], cy + DIRS[d][1])) {
        found = d;
        break;
      }
    }
    if (found < 0) break; // pixel isolé
    const prev = (found + 7) % 8;
    const px = cx + DIRS[prev][0];
    const py = cy + DIRS[prev][1];
    cx += DIRS[found][0];
    cy += DIRS[found][1];
    back = DIRS.findIndex(([dx, dy]) => cx + dx === px && cy + dy === py);
    if (back < 0) back = (found + 4) % 8;
    if (cx === sx && cy === sy) break;
    out.push([cx, cy]);
  }
  return out;
}

/** Simplification de Douglas-Peucker : de longs coups de ciseaux bien droits. */
function simplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let best = -1;
    let far = eps;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len;
      if (d > far) {
        far = d;
        best = i;
      }
    }
    if (best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

function closedSimplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 4) return pts;
  // Coupe la boucle au point le plus éloigné du départ, puis simplifie chaque moitié.
  let far = 0;
  let k = 0;
  pts.forEach(([x, y], i) => {
    const d = Math.hypot(x - pts[0][0], y - pts[0][1]);
    if (d > far) ((far = d), (k = i));
  });
  const a = simplify(pts.slice(0, k + 1), eps);
  const b = simplify([...pts.slice(k), pts[0]], eps);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

/**
 * Contours à découper : un polygone par morceau de jouet assez gros.
 * null si on ne trouve rien de sensé (fond pas uni, ou jouet qui remplit tout).
 */
export function outlines(px: Pixels): Pt[][] | null {
  const { width: w, height: h } = px;
  const bg = findBackground(px);
  if (!bg) return null;
  const raw = foregroundMask(px, bg);
  const total = raw.reduce((s, v) => s + v, 0);
  if (total < w * h * 0.03 || total > w * h * 0.97) return null;
  const diag = Math.hypot(w, h);
  const mask = dilate(raw, w, h, Math.max(1, Math.round(diag * 0.003)));

  // Repère les taches (8-connexité) et garde les grosses.
  const label = new Int32Array(w * h);
  const shapes: Pt[][] = [];
  let id = 0;
  for (let p = 0; p < w * h; p++) {
    if (!mask[p] || label[p]) continue;
    id++;
    let area = 0;
    const stack = [p];
    label[p] = id;
    while (stack.length) {
      const q = stack.pop()!;
      area++;
      const x = q % w;
      const y = (q / w) | 0;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const r = ny * w + nx;
        if (mask[r] && !label[r]) {
          label[r] = id;
          stack.push(r);
        }
      }
    }
    if (area < Math.max(total * 0.02, w * h * 0.002)) continue;
    const poly = closedSimplify(trace(mask, w, h, p), Math.max(1.5, diag * 0.009));
    if (poly.length >= 3) shapes.push(poly);
  }
  return shapes.length ? shapes : null;
}

/** Rectangle découpé un peu de travers, pour les photos sans fond uni. */
export function roughRect(w: number, h: number, seed: number): Pt[] {
  let s = seed || 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const j = (m: number) => rnd() * m;
  const mx = w * 0.035;
  const my = h * 0.035;
  return [
    [j(mx), j(my)],
    [w * (0.45 + j(0.1)), j(my * 0.6)],
    [w - j(mx), j(my)],
    [w - j(mx * 0.6), h * (0.45 + j(0.1))],
    [w - j(mx), h - j(my)],
    [w * (0.45 + j(0.1)), h - j(my * 0.6)],
    [j(mx), h - j(my)],
    [j(mx * 0.6), h * (0.45 + j(0.1))],
  ];
}
