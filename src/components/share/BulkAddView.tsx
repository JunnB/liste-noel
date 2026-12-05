"use client";

import { useMutation } from "convex/react";
import { ClipboardPaste, Layers, Link2, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@convex/_generated/api";
import { domainOf, errorMessage } from "@/lib/format";
import { parsePasted, type PastedItem } from "@/lib/share";
import { PageLoader } from "../RequireAuth";
import { TopBar } from "../TopBar";
import { useToast } from "../Toast";
import { addArgs, ListPicker, listHref, listLabel, NoEvent, rememberDestination, useDestinations, type Destination } from "./ListPicker";

/**
 * Faire une liste entière en une fois : on copie les liens au fil de sa
 * visite (ou une liste recopiée d'une note), on colle, on ajoute.
 */
export function BulkAddView() {
  const destinations = useDestinations();
  const addMany = useMutation(api.wishes.addMany);
  const toast = useToast();
  const router = useRouter();
  const [text, setText] = useState("");
  const [items, setItems] = useState<PastedItem[]>([]);
  const [dest, setDest] = useState<Destination | null>(null);
  const [busy, setBusy] = useState(false);
  const params = useSearchParams();

  // Venu depuis une liste précise : on la présélectionne.
  useEffect(() => {
    if (!destinations || dest) return;
    const event = destinations.find((d) => d._id === params.get("noel"));
    const owner = event?.lists.find((l) => (params.get("liste") ? l._id === params.get("liste") : l.isMe));
    if (event && owner) setDest({ event, owner });
  }, [destinations, dest, params]);

  if (destinations === undefined || destinations === null) {
    return (
      <>
        <TopBar />
        <PageLoader />
      </>
    );
  }

  const absorb = (value: string) => {
    const found = parsePasted(value);
    if (found.length === 0) return false;
    setItems((prev) => {
      const urls = new Set(prev.map((i) => i.url).filter(Boolean));
      return [...prev, ...found.filter((f) => !f.url || !urls.has(f.url))].slice(0, 50);
    });
    setText("");
    return true;
  };

  const pasteFromClipboard = async () => {
    try {
      const value = await navigator.clipboard.readText();
      if (!absorb(value)) toast("Rien à coller : copie d’abord un lien", "error");
    } catch {
      toast("Le téléphone refuse l’accès au presse-papiers : colle dans le champ ci-dessous", "error");
    }
  };

  const submit = async () => {
    if (!dest || items.length === 0) return;
    setBusy(true);
    try {
      const n = await addMany({
        ...addArgs(dest),
        items: items.map((i) => ({ title: i.title.trim() || "Sans nom", url: i.url, autoTitle: i.guessed })),
      });
      rememberDestination(dest);
      toast(`${n} envie${n > 1 ? "s" : ""} ajoutée${n > 1 ? "s" : ""} à ${listLabel(dest)}`);
      router.replace(listHref(dest));
    } catch (e) {
      toast(errorMessage(e), "error");
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar />
      <main id="contenu" className="mx-auto w-full max-w-xl px-4 pb-32 pt-6 sm:px-6">
        <p className="eyebrow flex items-center gap-2 text-muted">
          <Layers size={14} aria-hidden /> En une fois
        </p>
        <h1 className="display-lg mt-2">
          Coller <em>plusieurs liens</em>
        </h1>
        <p className="mt-3 text-muted">
          Sur le site, copie le lien de chaque article qui plaît, puis colle-les ici. Une idée sans lien ? Écris-la sur sa propre ligne.
        </p>

        {destinations.length === 0 ? (
          <NoEvent />
        ) : (
          <div className="mt-8 grid gap-6">
            <ListPicker destinations={destinations} value={dest} onChange={setDest} />

            <div className="grid gap-3">
              <button type="button" className="btn btn-ghost justify-center" onClick={pasteFromClipboard}>
                <ClipboardPaste size={18} aria-hidden /> Coller ce que j’ai copié
              </button>
              <label className="field">
                <span className="sr-only">Liens ou idées, un par ligne</span>
                <textarea
                  className="input min-h-[7rem] py-3"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData("text");
                    if (absorb(text + "\n" + pasted)) e.preventDefault();
                  }}
                  onBlur={() => text.trim() && absorb(text)}
                  placeholder={"https://www.smythstoys.com/…\nhttps://www.amazon.fr/…\nUn vélo rouge"}
                />
              </label>
              {text.trim() && (
                <button type="button" className="btn btn-ghost btn-sm justify-self-start" onClick={() => absorb(text)}>
                  Ajouter à la sélection
                </button>
              )}
            </div>

            {items.length > 0 && (
              <ul className="grid gap-2" aria-label="Envies à ajouter">
                {items.map((item, i) => (
                  <li key={`${item.url ?? ""}-${i}`} className="flex items-center gap-2 rounded-[18px] bg-card p-2 pl-4 shadow-[0_0_0_1px_var(--line)]">
                    <div className="min-w-0 flex-1">
                      <input
                        className="w-full bg-transparent py-1 font-semibold outline-none focus-visible:underline"
                        value={item.title}
                        maxLength={120}
                        aria-label={`Nom de l’envie ${i + 1}`}
                        onChange={(e) => {
                          const title = e.target.value;
                          setItems((prev) => prev.map((p, j) => (j === i ? { ...p, title, guessed: false } : p)));
                        }}
                      />
                      {item.url && (
                        <p className="flex items-center gap-1 truncate text-xs text-muted">
                          <Link2 size={12} aria-hidden /> {domainOf(item.url)}
                          {item.guessed && " · le nom sera complété si le site le permet"}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-icon btn-sm text-ink/50 hover:text-red"
                      aria-label={`Retirer « ${item.title} »`}
                      onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}
                    >
                      <X size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </main>

      {items.length > 0 && dest && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-paper/95 p-4 backdrop-blur">
          <div className="mx-auto max-w-xl">
            <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={submit}>
              {busy ? "Ajout…" : `Ajouter ${items.length} envie${items.length > 1 ? "s" : ""} à ${listLabel(dest)}`}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
