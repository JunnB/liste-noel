"use client";

import { Suspense } from "react";
import { RequireAuth, PageLoader } from "@/components/RequireAuth";
import { ShareView } from "@/components/ShareView";

export default function Page() {
  return (
    <RequireAuth>
      <Suspense fallback={<PageLoader />}>
        <ShareView />
      </Suspense>
    </RequireAuth>
  );
}
