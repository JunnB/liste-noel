import type { Metadata } from "next";
import { Suspense } from "react";
import { GuideView } from "@/components/guide/GuideView";
import { PageLoader } from "@/components/RequireAuth";

export const metadata: Metadata = {
  title: "Le petit guide",
  description: "Apprendre Sous le sapin en essayant, sur un faux téléphone : écrire sa liste, ajouter un article depuis un site, offrir un cadeau.",
};

// Ouvert à tous, sans compte : on peut envoyer le lien avant même l'inscription.
export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <GuideView />
    </Suspense>
  );
}
