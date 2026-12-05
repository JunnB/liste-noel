"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { Bell, BellOff, CircleQuestionMark, Gift, LogOut, TreePine } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { Avatar } from "./Avatar";
import { Logo } from "./Logo";
import { Sheet } from "./Sheet";
import { useToast } from "./Toast";
import { errorMessage, timeAgo } from "@/lib/format";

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
        <Logo tone={tone} compact />
        <nav aria-label="Navigation principale" className="flex min-w-0 items-center gap-1 sm:gap-2">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              data-tour={l.href === "/hotte" ? "nav-hotte" : undefined}
              aria-current={l.active ? "page" : undefined}
              className={`btn btn-sm shrink-0 gap-1.5 whitespace-nowrap ${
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
              <span className={l.active ? "max-[359px]:sr-only" : "max-[379px]:sr-only"}>{l.label}</span>
            </Link>
          ))}
          <Link
            href="/guide"
            data-tour="nav-guide"
            aria-label="Le petit guide"
            title="Le petit guide"
            className={`btn btn-icon btn-sm ${snow ? "text-snow/85 hover:bg-snow/10 hover:text-snow" : "text-ink/75 hover:bg-ink/5 hover:text-ink"}`}
          >
            <CircleQuestionMark size={18} aria-hidden />
          </Link>
          {me && <NotificationsButton snow={snow} />}
          {me && (
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="ml-1 shrink-0 rounded-full transition-transform duration-300 hover:scale-105"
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

function NotificationsButton({ snow }: { snow: boolean }) {
  const count = useQuery(api.notifications.unreadCount) ?? 0;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`btn btn-icon btn-sm relative ${snow ? "text-snow/85 hover:bg-snow/10 hover:text-snow" : "text-ink/75 hover:bg-ink/5 hover:text-ink"}`}
        aria-label={count > 0 ? `Nouvelles (${count} non lues)` : "Nouvelles"}
      >
        <Bell size={18} aria-hidden />
        {count > 0 && (
          <span className="tabular absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red px-1 font-mono text-[0.65rem] font-semibold leading-none text-snow">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
      <NotificationsSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function NotificationsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const items = useQuery(api.notifications.list, open ? {} : "skip");
  const markAllRead = useMutation(api.notifications.markAllRead);
  const router = useRouter();
  // On garde l'état « non lu » affiché pendant que la feuille est ouverte, et on marque tout lu en partant.
  const close = () => {
    if (items?.some((n) => !n.read)) markAllRead().catch(() => {});
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title="Les nouvelles" description="Ce qui bouge autour de tes Noëls. Rien qui gâcherait une surprise.">
      {items === undefined ? (
        <div className="grid gap-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-paper-2" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line-strong)] p-8 text-center text-muted">
          <BellOff className="mx-auto mb-3 text-ink/30" size={26} aria-hidden />
          Rien de neuf pour l’instant.
        </div>
      ) : (
        <ul className="-mx-2 grid gap-1">
          {items.map((n) => (
            <li key={n._id}>
              <button
                type="button"
                onClick={() => {
                  close();
                  if (n.link) router.push(n.link);
                }}
                className="flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-paper-2"
              >
                <span aria-hidden className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-red"}`} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm leading-snug ${n.read ? "text-ink/75" : "font-medium text-ink"}`}>{n.text}</span>
                  <span className="mt-1 block text-xs text-muted">
                    {timeAgo(n.at)}
                    {!n.read && <span className="sr-only"> · non lue</span>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
