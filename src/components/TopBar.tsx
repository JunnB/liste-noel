"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { Gift, LogOut, TreePine } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { Avatar } from "./Avatar";
import { Logo } from "./Logo";
import { Sheet } from "./Sheet";
import { useToast } from "./Toast";
import { errorMessage } from "@/lib/format";

export function TopBar({ tone = "ink" }: { tone?: "ink" | "snow" }) {
  const me = useQuery(api.users.me);
  const pathname = usePathname();
  const [profileOpen, setProfileOpen] = useState(false);
  const links = [
    { href: "/", label: "Mes Noëls", icon: TreePine, active: pathname === "/" || pathname.startsWith("/noel") },
    { href: "/hotte", label: "Ma hotte", icon: Gift, active: pathname.startsWith("/hotte") },
  ];
  const snow = tone === "snow";

  return (
    <header className={`relative z-20 ${snow ? "text-snow" : "text-ink"}`}>
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo tone={tone} />
        <nav aria-label="Navigation principale" className="flex items-center gap-1 sm:gap-2">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={l.active ? "page" : undefined}
              className={`btn btn-sm gap-1.5 ${
                l.active
                  ? snow
                    ? "bg-snow/15 text-snow"
                    : "bg-ink text-snow"
                  : snow
                    ? "text-snow/80 hover:bg-snow/10 hover:text-snow"
                    : "text-ink/75 hover:bg-ink/5 hover:text-ink"
              }`}
            >
              <l.icon size={16} aria-hidden />
              <span className="max-[380px]:sr-only">{l.label}</span>
            </Link>
          ))}
          {me && (
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="ml-1 rounded-full transition-transform duration-300 hover:scale-105"
              aria-label={`Mon profil (${me.name})`}
            >
              <Avatar person={me} size={36} />
            </button>
          )}
        </nav>
      </div>
      {me && <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} name={me.name} />}
    </header>
  );
}

function ProfileSheet({ open, onClose, name }: { open: boolean; onClose: () => void; name: string }) {
  const setName = useMutation(api.users.setName);
  const { signOut } = useAuthActions();
  const router = useRouter();
  const toast = useToast();
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);

  return (
    <Sheet open={open} onClose={onClose} title="Mon profil" description="Ton prénom est ce que voient tes proches.">
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await setName({ name: value });
            toast("Prénom mis à jour");
            onClose();
          } catch (err) {
            toast(errorMessage(err), "error");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="field">
          <span>Prénom</span>
          <input className="input" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="given-name" required maxLength={40} />
        </label>
        <button className="btn btn-ink" disabled={busy || value.trim() === name}>
          Enregistrer
        </button>
      </form>
      <hr className="my-6 border-[var(--line)]" />
      <button
        type="button"
        className="btn btn-ghost w-full"
        onClick={async () => {
          await signOut();
          onClose();
          router.replace("/");
        }}
      >
        <LogOut size={16} aria-hidden /> Se déconnecter
      </button>
    </Sheet>
  );
}
