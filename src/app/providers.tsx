"use client";

import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { MotionConfig } from "motion/react";
import { api } from "@convex/_generated/api";
import { ToastProvider } from "@/components/Toast";
import { TourProvider } from "@/components/tour/Tour";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConvexAuthProvider
      client={convex}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <TourProvider>{children}</TourProvider>
        </ToastProvider>
      </MotionConfig>
    </ConvexAuthProvider>
  );
}
