"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import type { Id } from "@convex/_generated/dataModel";
import { EventView } from "@/components/event/EventView";
import { RequireAuth } from "@/components/RequireAuth";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireAuth>
      <Suspense>
        <EventView eventId={id as Id<"events">} />
      </Suspense>
    </RequireAuth>
  );
}
