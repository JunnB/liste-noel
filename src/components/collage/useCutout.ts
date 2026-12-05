"use client";

import { useEffect, useState } from "react";
import { outlines, roughRect, type Pt } from "./cutout";

const cache = new Map<string, Promise<string | null>>();

/** Adresse lisible par le canvas : les images d'autres sites passent par notre relais. */
function readable(src: string) {
  if (src.startsWith("data:") || src.startsWith("blob:") || src.startsWith("/")) return src;
  return `/api/image?url=${encodeURIComponent(src)}`;
}

async function load(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  img.src = readable(src);
  await img.decode();
  return img;
}

/** Le jouet découpé, en PNG transparent, ou null si l'image n'a pas pu être lue. */
export function cutImage(src: string, seed: number): Promise<string | null> {
  const key = `${seed}:${src}`;
  let job = cache.get(key);
  if (!job) {
    job = (async () => {
      const img = await load(src);
      const W = img.naturalWidth;
      const H = img.naturalHeight;
      if (!W || !H) return null;
      // Analyse sur une petite copie (rapide), découpe sur une grande (nette à l'impression).
      const s = Math.min(1, 420 / Math.max(W, H));
      const w = Math.max(1, Math.round(W * s));
      const h = Math.max(1, Math.round(H * s));
      const small = document.createElement("canvas");
      small.width = w;
      small.height = h;
      const sc = small.getContext("2d", { willReadFrequently: true })!;
      sc.drawImage(img, 0, 0, w, h);
      const px = sc.getImageData(0, 0, w, h);
      const polys: Pt[][] = outlines(px) ?? [roughRect(w, h, seed)];

      const o = Math.min(1, 1100 / Math.max(W, H));
      const k = (W * o) / w;
      const xs = polys.flat().map(([x]) => x);
      const ys = polys.flat().map(([, y]) => y);
      const minX = Math.max(0, Math.min(...xs));
      const minY = Math.max(0, Math.min(...ys));
      const out = document.createElement("canvas");
      out.width = Math.max(1, Math.ceil((Math.min(w, Math.max(...xs)) - minX) * k));
      out.height = Math.max(1, Math.ceil((Math.min(h, Math.max(...ys)) - minY) * k));
      const ctx = out.getContext("2d")!;
      ctx.translate(-minX * k, -minY * k);
      ctx.beginPath();
      for (const poly of polys) {
        poly.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)));
        ctx.closePath();
      }
      ctx.clip();
      ctx.drawImage(img, 0, 0, W * o, H * o);
      return out.toDataURL("image/png");
    })().catch(() => null);
    cache.set(key, job);
  }
  return job;
}

/** undefined pendant la découpe, null si impossible. */
export function useCutout(src: string | undefined, seed: number): string | null | undefined {
  const [state, setState] = useState<{ src?: string; cut?: string | null }>({});
  useEffect(() => {
    if (!src) return;
    let live = true;
    void cutImage(src, seed).then((cut) => live && setState({ src, cut }));
    return () => {
      live = false;
    };
  }, [src, seed]);
  return state.src === src ? state.cut : undefined;
}
