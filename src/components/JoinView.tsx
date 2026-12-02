"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { countdownLabel, errorMessage, longDate } from "@/lib/format";
import { AvatarStack } from "./Avatar";
import { Logo, Star } from "./Logo";
import { PageLoader } from "./RequireAuth";
import { Snow } from "./Snow";
import { useToast } from "./Toast";

export function JoinView({ code }: { code: string }) {
  const preview = useQuery(api.events.preview, { code });
  const { isAuthenticated, isLoading } = useConvexAuth();
  const join = useMutation(api.events.join);
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const here = `/rejoindre/${encodeURIComponent(code)}`;

  return (
    <div className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-ink text-snow">
      <Snow density={70} />
      <header className="relative mx-auto flex h-18 w-full max-w-6xl items-center px-4 sm:px-6">
        <Logo tone="snow" />
      </header>
      <main id="contenu" className="relative mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 pb-16">
        {preview === undefined ? (
          <PageLoader label="On cherche ton invitation…" />
        ) : preview === null ? (
          <div className="text-center">
            <h1 className="display-lg">Ce code ne mène nulle part</h1>
            <p className="mt-4 text-snow/75">Vérifie le lien ou le code auprès de la personne qui t’a invité.</p>
            <Link href="/" className="btn btn-snow mt-8">
              Retour à l’accueil
            </Link>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}>
            <p className="eyebrow flex items-center gap-2 text-gold-soft">
              <Star className="h-3 w-3 animate-twinkle text-gold" /> Tu es invité·e
            </p>
            <h1 className="display-xl mt-5">{preview.title}</h1>
            <p className="mt-4 text-lg text-snow/80">
              <span className="first-letter:uppercase">{longDate(preview.date)}</span> · {countdownLabel(preview.date)}
            </p>
            <div className="mt-8 flex items-center gap-4 rounded-3xl bg-snow/10 p-4">
              <AvatarStack people={preview.people} max={6} />
              <p className="text-sm text-snow/85">
                Organisé par <strong className="text-snow">{preview.owner.name}</strong>
                {preview.memberCount > 1 && <> · {preview.memberCount} personnes déjà là</>}
              </p>
            </div>

            <div className="mt-10 grid gap-3">
              {isLoading ? null : !isAuthenticated ? (
                <>
                  <Link href={`/connexion?mode=inscription&next=${encodeURIComponent(here)}`} className="btn btn-primary h-14 text-base">
                    Créer mon compte et rejoindre <ArrowRight size={18} aria-hidden />
                  </Link>
                  <Link href={`/connexion?next=${encodeURIComponent(here)}`} className="btn h-12 text-snow shadow-[inset_0_0_0_1.5px_rgba(255,253,248,.35)] hover:bg-snow/10">
                    J’ai déjà un compte
                  </Link>
                </>
              ) : preview.alreadyMember ? (
                <Link href={`/noel/${preview._id}`} className="btn btn-snow h-14 text-base">
                  Tu en fais déjà partie : ouvrir <ArrowRight size={18} aria-hidden />
                </Link>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary h-14 text-base"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const id = await join({ code });
                      toast("Bienvenue ! Commence par écrire ta liste.");
                      router.replace(`/noel/${id}`);
                    } catch (e) {
                      toast(errorMessage(e), "error");
                      setBusy(false);
                    }
                  }}
                >
                  Rejoindre ce Noël <ArrowRight size={18} aria-hidden />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
