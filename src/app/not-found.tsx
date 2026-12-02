import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main id="contenu" className="mx-auto flex min-h-[100svh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <Logo />
      <p className="display-xl mt-12 italic text-red">404</p>
      <h1 className="mt-4 text-3xl">Ce cadeau n’est pas sous le sapin.</h1>
      <p className="mt-3 text-muted">La page que tu cherches n’existe pas, ou plus.</p>
      <Link href="/" className="btn btn-ink mt-8">
        Retour à l’accueil
      </Link>
    </main>
  );
}
