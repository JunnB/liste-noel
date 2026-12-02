"use client";

import { useConvexAuth } from "convex/react";
import { Dashboard } from "@/components/Dashboard";
import { Landing } from "@/components/Landing";
import { PageLoader } from "@/components/RequireAuth";

export default function Home() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  if (isLoading) return <PageLoader />;
  return isAuthenticated ? <Dashboard /> : <Landing />;
}
