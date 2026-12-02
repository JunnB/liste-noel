"use client";

import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { useAction, useConvexAuth, useMutation } from "convex/react";
import { Eye, EyeOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { api } from "@convex/_generated/api";
import { Logo, Star } from "./Logo";
import { Snow } from "./Snow";

type UserError = { error: string; retryAfterMs?: number; minimumLength?: number };

function describe(e: UserError, mode: "signin" | "signup"): string {
  switch (e.error) {
    case "USERNAME_TAKEN":
      return "Un compte existe déjà avec cette adresse. Connecte-toi plutôt.";
    case "PASSWORD_TOO_SHORT":
      return `Le mot de passe doit faire au moins ${e.minimumLength ?? 10} caractères.`;
    case "PASSWORD_TOO_LONG":
      return "Ce mot de passe est trop long.";
    case "PASSWORD_TOO_COMMON":
      return "Ce mot de passe est trop courant : choisis-en un plus personnel.";
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Le mot de passe ne doit pas commencer ni finir par un espace.";
    case "INVALID_CREDENTIALS":
    case "USER_NOT_FOUND":
      return "Adresse ou mot de passe incorrect.";
    case "RATE_LIMITED":
      return `Trop d’essais. Réessaie dans ${Math.ceil((e.retryAfterMs ?? 60000) / 60000)} min.`;
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
    case "USERNAME_HAS_INVALID_CHARACTERS":
    case "USERNAME_HAS_SURROUNDING_WHITESPACE":
      return "Cette adresse e-mail n’est pas valide.";
    default:
      return mode === "signup" ? "Impossible de créer le compte pour l’instant." : "Connexion impossible pour l’instant.";
  }
}

export function AuthForm() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState<"signin" | "signup">(
    params.get("mode") === "inscription" ? "signup" : "signin",
  );
  const { isAuthenticated } = useConvexAuth();
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth);
  const setName = useMutation(api.users.setName);
  const claimLegacy = useAction(api.legacy.claimLegacyPassword);

  const [name, setNameValue] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingName, setPendingName] = useState<string | null>(null);
  const errorId = useId();

  // Après l'inscription, on attend que la session soit active pour enregistrer le prénom.
  useEffect(() => {
    if (!isAuthenticated) return;
    if (pendingName) {
      setName({ name: pendingName })
        .catch(() => {})
        .finally(() => router.replace(next));
      setPendingName(null);
      return;
    }
    if (!signingUp) router.replace(next);
  }, [isAuthenticated, pendingName, next, router, setName, signingUp]);

  const busy = signingIn || signingUp || pendingName !== null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const username = email.trim().toLowerCase();
    if (mode === "signup") {
      if (!name.trim()) return setError("Indique ton prénom.");
      setPendingName(name.trim());
      const res = await signUp({ username, password });
      if (res.status !== "complete") {
        setPendingName(null);
        setError(describe(res.userError as UserError, "signup"));
      }
    } else {
      const attempt = () =>
        signIn({ username, password }).catch(() => ({ status: "error" as const, userError: { error: "INVALID_CREDENTIALS" } }));
      let res = await attempt();
      // Compte de la première version : son ancien mot de passe est converti
      // à la première connexion réussie.
      if (res.status !== "complete" && (await claimLegacy({ username, password }).catch(() => false))) {
        res = await attempt();
      }
      if (res.status !== "complete") setError(describe(res.userError as UserError, "signin"));
    }
  }

  return (
    <div className="grid min-h-[100svh] lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative isolate hidden overflow-hidden bg-ink p-10 text-snow lg:flex lg:flex-col lg:justify-between">
        <Snow density={50} />
        <Logo tone="snow" />
        <div className="relative">
          <Star className="mb-8 h-10 w-10 animate-twinkle text-gold" />
          <p className="display-lg max-w-md">
            « Cette année, <em className="text-gold-soft">personne</em> n’a eu deux fois le même livre. »
          </p>
          <p className="mt-6 text-snow/70">— Une famille presque organisée</p>
        </div>
        <p className="relative text-sm text-snow/60">Ta liste reste une surprise, même pour toi.</p>
      </aside>

      <main id="contenu" className="flex flex-col px-5 py-6 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <div role="tablist" aria-label="Choix du formulaire" className="mb-10 inline-flex self-start rounded-full bg-paper-2 p-1">
            {(
              [
                ["signin", "Se connecter"],
                ["signup", "Créer un compte"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                role="tab"
                type="button"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`relative rounded-full px-4 py-2 text-sm font-semibold transition-colors ${mode === m ? "text-snow" : "text-ink/70 hover:text-ink"}`}
              >
                {mode === m && (
                  <motion.span layoutId="auth-tab" className="absolute inset-0 -z-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
                )}
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.h1
              key={mode}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35 }}
              className="display-lg"
            >
              {mode === "signin" ? (
                <>
                  Bon retour <em>parmi nous</em>.
                </>
              ) : (
                <>
                  Bienvenue <em>sous le sapin</em>.
                </>
              )}
            </motion.h1>
          </AnimatePresence>
          <p className="mt-3 text-muted">
            {next.startsWith("/rejoindre")
              ? "Connecte-toi pour rejoindre le Noël auquel on t’a invité."
              : mode === "signin"
                ? "Retrouve ta liste et celles de tes proches."
                : "Une minute, et ta liste est prête."}
          </p>

          <form onSubmit={onSubmit} className="mt-8 grid gap-4" noValidate={false} aria-describedby={error ? errorId : undefined}>
            {mode === "signup" && (
              <label className="field">
                <span>Prénom</span>
                <input className="input" value={name} onChange={(e) => setNameValue(e.target.value)} autoComplete="given-name" required maxLength={40} placeholder="Comme tes proches t’appellent" />
              </label>
            )}
            <label className="field">
              <span>Adresse e-mail</span>
              <input
                className="input"
                type="email"
                inputMode="email"
                id="username"
                name="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </label>
            <div className="field">
              <label htmlFor="password" className="text-[0.85rem] font-semibold text-ink-2">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  className="input pr-12"
                  id="password"
                  name="password"
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  minLength={mode === "signup" ? 10 : undefined}
                  required
                  aria-describedby={mode === "signup" ? "pw-hint" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-paper-2 hover:text-ink"
                  aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  aria-pressed={show}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {mode === "signup" && (
                <p id="pw-hint" className="text-xs text-muted">
                  10 caractères minimum. Une petite phrase, c’est parfait.
                </p>
              )}
            </div>

            <AnimatePresence>
              {error && (
                <motion.p
                  id={errorId}
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="rounded-2xl bg-red-soft px-4 py-3 text-sm font-medium text-red-2"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <button className="btn btn-primary mt-2 h-13 text-base" disabled={busy}>
              {busy ? "Un instant…" : mode === "signin" ? "Se connecter" : "Créer mon compte"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

function safeNext(raw: string | null) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}
