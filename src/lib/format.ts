const euro = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function money(n: number | undefined | null) {
  if (n === undefined || n === null) return "";
  // 12 € plutôt que 12,00 €, mais 12,50 € si besoin.
  return euro.format(Math.round(n * 100) / 100).replace(/,00(?=\s)/, "");
}

/** Lit un montant saisi à la française (« 12,5 » ou « 12.50 »). */
export function parseAmount(raw: string): number | undefined {
  const t = raw.replace(/\s/g, "").replace("€", "").replace(",", ".");
  if (t === "") return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

const MS_DAY = 86_400_000;

/** Nombre de jours (calendaires, heure locale) avant la date. */
export function daysUntil(ts: number, now = Date.now()) {
  const a = new Date(now);
  const b = new Date(ts);
  const start = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const end = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  return Math.round((end - start) / MS_DAY);
}

export function countdownLabel(ts: number) {
  const d = daysUntil(ts);
  if (d > 1) return `J–${d}`;
  if (d === 1) return "Demain !";
  if (d === 0) return "C'est aujourd'hui";
  return "C'est passé";
}

export function longDate(ts: number) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(ts);
}

/** Date (UTC midi) -> valeur pour <input type="date">. */
export function toDateInput(ts: number) {
  return new Date(ts).toISOString().slice(0, 10);
}
export function fromDateInput(v: string) {
  const [y, m, d] = v.split("-").map(Number);
  return Date.UTC(y, m - 1, d, 12);
}

export function plural(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`;
}

export function domainOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "data" in e && typeof (e as { data: unknown }).data === "string") {
    return (e as { data: string }).data;
  }
  return "Oups, quelque chose s'est mal passé. Réessaie.";
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "Bonne nuit";
  if (h < 18) return "Bonjour";
  return "Bonsoir";
}

/** « à l’instant », « il y a 5 min », « hier »… */
export function timeAgo(ts: number, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return "à l’instant";
  const m = Math.round(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  if (d === 1) return "hier";
  if (d < 7) return `il y a ${d} jours`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(ts);
}
