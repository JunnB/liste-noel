"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import type { Id } from "@convex/_generated/dataModel";
import { CollageView } from "@/components/collage/CollageView";
import { PageLoader, RequireAuth } from "@/components/RequireAuth";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireAuth>
      <Suspense fallback={<PageLoader />}>
        <CollageView eventId={id as Id<"events">} />
      </Suspense>
    </RequireAuth>
  );
}
