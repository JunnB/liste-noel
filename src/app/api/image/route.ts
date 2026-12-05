import type { NextRequest } from "next/server";

// Relais d'images pour le collage : le navigateur ne peut pas lire les pixels
// d'une image d'un autre site (CORS), or il en a besoin pour détourer le jouet.
// On ne relaie que des images, petites, depuis des adresses publiques.

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024;
const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|0\.0\.0\.0|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[?::1\]?|\[?f[cd]|\[?fe80)/i;

function publicUrl(raw: string | null): URL | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password || PRIVATE_HOST.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  let url = publicUrl(req.nextUrl.searchParams.get("url"));
  if (!url) return new Response("Adresse refusée", { status: 400 });
  try {
    let res: Response | null = null;
    // Redirections suivies à la main pour revérifier chaque adresse.
    for (let hop = 0; hop < 4; hop++) {
      res = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; SousLeSapin/1.0)", Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8" },
      });
      if (res.status < 300 || res.status >= 400) break;
      const next = publicUrl(new URL(res.headers.get("location") ?? "", url).toString());
      if (!next) return new Response("Redirection refusée", { status: 400 });
      url = next;
    }
    if (!res || !res.ok) return new Response("Image introuvable", { status: 502 });
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/") || type.includes("svg")) return new Response("Pas une image", { status: 415 });
    if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return new Response("Image trop lourde", { status: 413 });
    const body = await res.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return new Response("Image trop lourde", { status: 413 });
    return new Response(body, {
      headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400, s-maxage=604800", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response("Image injoignable", { status: 502 });
  }
}
