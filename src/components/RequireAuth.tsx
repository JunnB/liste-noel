"use client";

import { useConvexAuth } from "convex/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Star } from "./Logo";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/connexion?next=${encodeURIComponent(pathname + window.location.search)}`);
    }
  }, [isLoading, isAuthenticated, pathname, router]);

  if (isLoading || !isAuthenticated) return <PageLoader />;
  return <>{children}</>;
}

export function PageLoader({ label = "Chargement…" }: { label?: string }) {
  return (
    <div className="grid min-h-[60dvh] place-items-center" role="status">
      <div className="flex flex-col items-center gap-3 text-muted">
        <Star className="h-7 w-7 animate-twinkle text-gold" />
        <span className="text-sm">{label}</span>
      </div>
    </div>
  );
}
