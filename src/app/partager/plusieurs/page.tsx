"use client";

import { Suspense } from "react";
import { PageLoader, RequireAuth } from "@/components/RequireAuth";
import { BulkAddView } from "@/components/share/BulkAddView";

export default function Page() {
  return (
    <RequireAuth>
      <Suspense fallback={<PageLoader />}>
        <BulkAddView />
      </Suspense>
    </RequireAuth>
  );
}
